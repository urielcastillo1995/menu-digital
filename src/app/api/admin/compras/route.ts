import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

function genNumber(): string {
  const now = new Date();
  const date = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `PO-${date}-${rand}`;
}

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const restaurantId = req.nextUrl.searchParams.get("restaurantId") ?? session.restaurantId;
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ orders: [] });

  const { data } = await admin
    .from("purchase_orders")
    .select("*")
    .eq("restaurant_id", restaurantId)
    .order("created_at", { ascending: false });

  return NextResponse.json({ orders: data ?? [] });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await req.json();
  const { restaurantId, supplierName, notes, items, subtotal, tax, total } = body;

  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ error: "db unavailable" }, { status: 503 });

  const { data: order, error } = await admin
    .from("purchase_orders")
    .insert({
      restaurant_id: restaurantId,
      number: genNumber(),
      supplier_name: supplierName || null,
      notes: notes || null,
      status: "pending",
      subtotal,
      tax,
      total,
    })
    .select()
    .single();

  if (error || !order) return NextResponse.json({ error: error?.message }, { status: 500 });

  if (items?.length) {
    await admin.from("purchase_order_items").insert(
      items.map((i: { product_name: string; unit_price: number; quantity: number; received: number; subtotal: number }) => ({
        purchase_order_id: order.id,
        product_name: i.product_name,
        unit_price: i.unit_price,
        quantity: i.quantity,
        received: 0,
        subtotal: i.subtotal,
      }))
    );
  }

  return NextResponse.json({ ok: true, order });
}
