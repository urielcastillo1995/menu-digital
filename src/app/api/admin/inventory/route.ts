import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const restaurantId = req.nextUrl.searchParams.get("restaurantId") ?? session.restaurantId;
  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ items: [] });

  const { data } = await db
    .from("inventory_items")
    .select("*")
    .eq("restaurant_id", restaurantId)
    .order("name");

  return NextResponse.json({ items: data ?? [] });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await req.json();
  const { name, sku, category, unit, stock, minStock, costPerUnit, notes, restaurantId } = body;

  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ error: "db unavailable" }, { status: 503 });

  const rid = restaurantId ?? session.restaurantId;

  const { data, error } = await db
    .from("inventory_items")
    .insert({
      restaurant_id: rid,
      name,
      sku: sku || null,
      category: category || null,
      unit: unit || "pz",
      stock: stock ?? 0,
      min_stock: minStock ?? 0,
      cost_per_unit: costPerUnit ?? 0,
      notes: notes || null,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Record initial stock as entrada movement if stock > 0
  if ((stock ?? 0) > 0) {
    await db.from("inventory_movements").insert({
      restaurant_id: rid,
      item_id: data.id,
      type: "entrada",
      quantity: stock,
      notes: "Stock inicial",
      created_by: session.name,
    });
  }

  return NextResponse.json({ item: data });
}

export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await req.json();
  const { id, name, sku, category, unit, minStock, costPerUnit, notes } = body;

  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ error: "db unavailable" }, { status: 503 });

  const { data, error } = await db
    .from("inventory_items")
    .update({
      name,
      sku: sku || null,
      category: category || null,
      unit: unit || "pz",
      min_stock: minStock ?? 0,
      cost_per_unit: costPerUnit ?? 0,
      notes: notes || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ item: data });
}

export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ error: "db unavailable" }, { status: 503 });

  await db.from("inventory_items").delete().eq("id", id);
  return NextResponse.json({ ok: true });
}
