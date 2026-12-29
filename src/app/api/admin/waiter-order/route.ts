import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { canAccess } from "@/lib/permissions";
import {
  resolveRestaurantId, getOpenTableSession, createTableSession,
  getTableSessionById, createOrder, logEvent, getRestaurants,
} from "@/lib/data";
import type { TableItem, OrderItem, OrderStatus } from "@/lib/types";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { flags } from "@/lib/env";

async function deductInventoryForOrder(restaurantId: string, orderItems: OrderItem[], orderId: string) {
  const db = getSupabaseAdmin();
  if (!db) return;
  for (const item of orderItems) {
    if (!item.productId || !item.qty) continue;
    const { data: product } = await db.from("products").select("inventory_item_id, inventory_qty").eq("id", item.productId).maybeSingle();
    if (!product?.inventory_item_id) continue;
    const totalQty = (product.inventory_qty ?? 1) * item.qty;
    const { data: invItem } = await db.from("inventory_items").select("id, stock").eq("id", product.inventory_item_id).maybeSingle();
    if (!invItem) continue;
    const newStock = Math.max(0, (invItem.stock ?? 0) - totalQty);
    await db.from("inventory_items").update({ stock: newStock, updated_at: new Date().toISOString() }).eq("id", invItem.id);
    await db.from("inventory_movements").insert({
      restaurant_id: restaurantId, item_id: invItem.id, type: "salida",
      quantity: totalQty, notes: `Pedido #${orderId.slice(-6)}`, created_by: "Sistema",
    });
  }
}

// Waiter sends a round of items to kitchen for a specific table.
// Creates a table session if none exists, then creates the order.
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || session.restaurantId === null) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!canAccess(session.role, session.permissions, "waiter")) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  const body = await req.json() as {
    mesa: string;
    items: { productId: string; name: string; qty: number; unitPrice: number; forName?: string; notes?: string }[];
    waiterName?: string;
    customerPhone?: string;
  };

  const { mesa, items, waiterName, customerPhone } = body;
  if (!mesa || !items?.length) return NextResponse.json({ error: "bad request" }, { status: 400 });

  // Get or create table session
  let ts = await getOpenTableSession(restaurantId, mesa);
  if (!ts || ts.status === "closed") {
    const { createTableSession: create } = await import("@/lib/data");
    ts = await create(restaurantId, mesa, 1, {
      id: `pt_w${Date.now().toString(36)}`,
      name: waiterName ?? "Mesero",
      items: [],
      ready: false,
      joinedAt: new Date().toISOString(),
    });
  }
  if (!ts) return NextResponse.json({ error: "could not create session" }, { status: 500 });

  // Build order items and history entries
  const orderItems: OrderItem[] = items.map((it) => ({
    productId: it.productId,
    name: it.name,
    qty: it.qty,
    unitPrice: it.unitPrice,
    notes: [it.forName, it.notes].filter(Boolean).join(" · ") || undefined,
  }));

  const historyItems: TableItem[] = items.map((it) => ({
    productId: it.productId,
    name: it.name,
    qty: it.qty,
    unitPrice: it.unitPrice,
    forName: it.forName ?? waiterName ?? "Mesero",
    notes: it.notes,
  }));

  const round = (ts.orderIds?.length ?? 0) + 1;
  const restaurants = await getRestaurants();
  const restaurant = restaurants.find((r) => r.id === restaurantId);
  const subtotal = orderItems.reduce((s, i) => s + i.qty * i.unitPrice, 0);

  // Check if all items skip kitchen (e.g. beverages category)
  let allSkipKitchen = false;
  if (flags.supabase) {
    const db = getSupabaseAdmin();
    if (db) {
      const productIds = orderItems.map((i) => i.productId).filter(Boolean);
      const { data: prods } = await db.from("products").select("id, category_id").in("id", productIds);
      if (prods?.length) {
        const catIds = [...new Set(prods.map((p) => p.category_id))];
        const { data: cats } = await db.from("categories").select("id, skip_kitchen").in("id", catIds);
        allSkipKitchen = catIds.every((cid) => cats?.find((c) => c.id === cid)?.skip_kitchen);
      }
    }
  }

  const orderStatus: OrderStatus = allSkipKitchen ? "ready" : "received";

  const order = {
    id: `o_${Date.now().toString(36)}`,
    restaurantId,
    type: "dine_in" as const,
    status: orderStatus,
    items: orderItems,
    subtotal,
    tip: 0,
    deliveryFee: 0,
    total: subtotal,
    currency: restaurant?.baseCurrency ?? "MXN",
    tableLabel: `Mesa ${mesa}${round > 1 ? ` · Ronda ${round}` : ""}`,
    customerName: waiterName ?? "Mesero",
    customerPhone: customerPhone ?? undefined,
    paymentMethod: "cash" as const,
    paymentStatus: "pending" as const,
    processor: "manual" as const,
    createdAt: new Date().toISOString(),
  };

  await createOrder(order);
  await logEvent({ restaurantId, type: "order", payload: { total: subtotal, type: "dine_in", shared: false, round } });

  // If all items skip kitchen, deduct inventory immediately (no "preparing" step)
  if (allSkipKitchen) {
    await deductInventoryForOrder(restaurantId, orderItems, order.id);
  }

  // Update session history and orderIds in Supabase
  if (flags.supabase) {
    const db = getSupabaseAdmin();
    if (db) {
      const existing = await getTableSessionById(ts.id);
      if (existing) {
        const newHistory = [...(existing.history ?? []), ...historyItems];
        const newOrderIds = [...(existing.orderIds ?? []), order.id];
        await db.from("table_sessions").update({
          history: newHistory,
          order_ids: newOrderIds,
          order_id: order.id,
          status: "open",
        }).eq("id", ts.id);
      }
    }
  }

  return NextResponse.json({ ok: true, orderId: order.id, sessionId: ts.id });
}
