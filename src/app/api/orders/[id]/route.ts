import { NextRequest, NextResponse } from "next/server";
import { getOrder, getProducts, updateOrderItems, savePendingAdditions } from "@/lib/data";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const order = await getOrder(id);
  if (!order) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ order });
}

// PATCH /api/orders/[id] — append items to an active order.
// pending_confirmation → merges directly into order items.
// received / preparing → stores in pendingAdditions, waiting for caja approval.
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const order = await getOrder(id);
  if (!order) return NextResponse.json({ error: "not found" }, { status: 404 });

  const EDITABLE = ["pending_confirmation", "received", "preparing"];
  if (!EDITABLE.includes(order.status)) {
    return NextResponse.json({ error: "order_not_editable" }, { status: 409 });
  }

  const body = await req.json() as {
    items: { productId: string; upsellId?: string; qty: number; notes?: string; name?: string; modifiers?: { groupName: string; optionName: string; price: number }[] }[];
    tipPercent: number;
  };

  const products = await getProducts(order.restaurantId);
  const newItems = [];
  for (const line of body.items) {
    const p = products.find((x) => x.id === line.productId);
    if (!p || !p.available) continue;
    const opt = line.upsellId ? (p.upsells ?? []).find((o) => o.id === line.upsellId) : undefined;
    const modifierExtra = (line.modifiers ?? []).reduce((s, m) => s + (m.price ?? 0), 0);
    const unitPrice = p.price + (opt?.price ?? 0) + modifierExtra;
    newItems.push({
      productId: p.id,
      name: line.name ?? (opt ? `${p.name.es} · ${opt.name.es}` : p.name.es),
      qty: Math.max(1, line.qty),
      unitPrice,
      notes: line.notes,
      modifiers: line.modifiers,
    });
  }
  if (!newItems.length) return NextResponse.json({ error: "empty" }, { status: 400 });

  if (order.status === "pending_confirmation") {
    // Merge directly — order hasn't been sent to kitchen yet.
    const mergedItems = [...order.items];
    for (const ni of newItems) {
      const existing = mergedItems.find(
        (i) => i.productId === ni.productId && (i.notes ?? "") === (ni.notes ?? ""),
      );
      if (existing) existing.qty += ni.qty;
      else mergedItems.push(ni);
    }
    const subtotal = mergedItems.reduce((s, i) => s + i.qty * i.unitPrice, 0);
    const tip = Math.round(subtotal * (body.tipPercent / 100));
    const total = subtotal + tip + order.deliveryFee;
    await updateOrderItems(id, mergedItems, subtotal, tip, total);
    return NextResponse.json({ ok: true, mode: "merged" });
  }

  // Order already in kitchen (received/preparing): queue as pending additions for caja.
  const existingAdditions = order.pendingAdditions ?? [];
  const merged = [...existingAdditions];
  for (const ni of newItems) {
    const existing = merged.find(
      (i) => i.productId === ni.productId && (i.notes ?? "") === (ni.notes ?? ""),
    );
    if (existing) existing.qty += ni.qty;
    else merged.push(ni);
  }
  await savePendingAdditions(id, merged);
  return NextResponse.json({ ok: true, mode: "pending" });
}
