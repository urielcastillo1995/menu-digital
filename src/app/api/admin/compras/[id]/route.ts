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
    await admin
      .from("purchase_order_items")
      .update({ received: body.received })
      .eq("id", body.itemId);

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
