import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ error: "db unavailable" }, { status: 503 });

  const { data: order } = await admin
    .from("purchase_orders")
    .select("*, items:purchase_order_items(*)")
    .eq("id", id)
    .single();

  return NextResponse.json({ order });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json();
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ error: "db unavailable" }, { status: 503 });

  // Update order status
  if (body.status) {
    await admin.from("purchase_orders").update({ status: body.status }).eq("id", id);
  }

  // Update received quantity on a single item
  if (body.itemId !== undefined && body.received !== undefined) {
    // Get previous received to calculate delta
    const { data: prevItem } = await admin
      .from("purchase_order_items")
      .select("received, quantity, product_name, purchase_order_id")
      .eq("id", body.itemId)
      .single();

    const prevReceived = prevItem?.received ?? 0;
    const delta = (body.received ?? 0) - prevReceived;

    await admin
      .from("purchase_order_items")
      .update({ received: body.received })
      .eq("id", body.itemId);

    // Sync inventory: add delta as entrada if product exists
    if (delta > 0 && prevItem?.product_name) {
      const { data: order } = await admin
        .from("purchase_orders")
        .select("restaurant_id")
        .eq("id", id)
        .single();

      if (order?.restaurant_id) {
        const { data: invItem } = await admin
          .from("inventory_items")
          .select("id, stock")
          .eq("restaurant_id", order.restaurant_id)
          .ilike("name", prevItem.product_name)
          .maybeSingle();

        if (invItem) {
          await admin.from("inventory_items").update({ stock: invItem.stock + delta, updated_at: new Date().toISOString() }).eq("id", invItem.id);
          await admin.from("inventory_movements").insert({
            restaurant_id: order.restaurant_id,
            item_id: invItem.id,
            type: "entrada",
            quantity: delta,
            notes: `Compra recibida`,
            created_by: session.name,
          });
        }
      }
    }

    // Auto-detect status: check if all items received
    const { data: items } = await admin
      .from("purchase_order_items")
      .select("quantity, received")
      .eq("purchase_order_id", id);

    if (items) {
      const allReceived = items.every(i => i.received >= i.quantity);
      const anyReceived = items.some(i => i.received > 0);
      const newStatus = allReceived ? "received" : anyReceived ? "partial" : "pending";
      await admin.from("purchase_orders").update({ status: newStatus }).eq("id", id);
    }
  }

  return NextResponse.json({ ok: true });
}
