import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { updateOrderStatus, deleteOrder, acceptOrderAdditions } from "@/lib/data";
import type { OrderStatus } from "@/lib/types";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!session || session.restaurantId === null) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = (await req.json()) as {
    id: string;
    status?: OrderStatus;
    reason?: string;
    etaNote?: string;
    action?: "accept_additions";
  };
  const { id, status, reason, etaNote, action } = body;

  if (action === "accept_additions") {
    await acceptOrderAdditions(id, etaNote);
    return NextResponse.json({ ok: true });
  }

  if (status) {
    await updateOrderStatus(id, status, reason, etaNote);

    // Deduct inventory when order moves to "preparing"
    if (status === "preparing") {
      const db = getSupabaseAdmin();
      if (db) {
        const { data: order } = await db.from("orders").select("restaurant_id, items").eq("id", id).single();
        if (order?.items && Array.isArray(order.items)) {
          for (const item of order.items as { productId?: string; quantity?: number }[]) {
            if (!item.productId || !item.quantity) continue;
            const { data: product } = await db.from("products").select("inventory_item_id, inventory_qty").eq("id", item.productId).maybeSingle();
            if (!product?.inventory_item_id) continue;
            const totalQty = (product.inventory_qty ?? 1) * item.quantity;
            const { data: invItem } = await db.from("inventory_items").select("id, stock").eq("id", product.inventory_item_id).maybeSingle();
            if (!invItem) continue;
            const newStock = Math.max(0, (invItem.stock ?? 0) - totalQty);
            await db.from("inventory_items").update({ stock: newStock, updated_at: new Date().toISOString() }).eq("id", invItem.id);
            await db.from("inventory_movements").insert({
              restaurant_id: order.restaurant_id,
              item_id: invItem.id,
              type: "salida",
              quantity: totalQty,
              notes: `Pedido #${id.slice(-6)}`,
              created_by: "Sistema",
            });
          }
        }
      }
    }
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session || session.restaurantId === null) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = (await req.json()) as { id: string };
  await deleteOrder(id);
  return NextResponse.json({ ok: true });
}
