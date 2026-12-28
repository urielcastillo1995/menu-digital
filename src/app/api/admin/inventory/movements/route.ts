import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const restaurantId = req.nextUrl.searchParams.get("restaurantId") ?? session.restaurantId;
  const itemId = req.nextUrl.searchParams.get("itemId");
  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ movements: [] });

  let query = db
    .from("inventory_movements")
    .select("*, inventory_items(name, unit)")
    .eq("restaurant_id", restaurantId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (itemId) query = query.eq("item_id", itemId);

  const { data } = await query;
  return NextResponse.json({ movements: data ?? [] });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await req.json();
  const { itemId, type, quantity, notes, restaurantId } = body;

  if (!itemId || !type || !quantity) {
    return NextResponse.json({ error: "itemId, type y quantity son requeridos" }, { status: 400 });
  }

  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ error: "db unavailable" }, { status: 503 });

  const rid = restaurantId ?? session.restaurantId;

  // Update stock
  const delta = type === "salida" ? -Math.abs(quantity) : Math.abs(quantity);
  const { data: item } = await db.from("inventory_items").select("stock").eq("id", itemId).single();
  const newStock = (item?.stock ?? 0) + delta;

  await db.from("inventory_items").update({ stock: newStock, updated_at: new Date().toISOString() }).eq("id", itemId);

  // Record movement
  const { data, error } = await db
    .from("inventory_movements")
    .insert({
      restaurant_id: rid,
      item_id: itemId,
      type,
      quantity: Math.abs(quantity),
      notes: notes || null,
      created_by: session.name,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ movement: data, newStock });
}
