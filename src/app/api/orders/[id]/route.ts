import { NextRequest, NextResponse } from "next/server";
import { getOrder, getProducts, updateOrderItems } from "@/lib/data";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const order = await getOrder(id);
  if (!order) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ order });
}

// PATCH /api/orders/[id] — append items to a pending_confirmation order.
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const order = await getOrder(id);
  if (!order) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (order.status !== "pending_confirmation") {
    return NextResponse.json({ error: "order_not_editable" }, { status: 409 });
  }

  const body = await req.json() as {
    items: { productId: string; upsellId?: string; qty: number; notes?: string; name?: string }[];
    tipPercent: number;
  };

  const products = await getProducts(order.restaurantId);
  const newItems = [];
  for (const line of body.items) {
    const p = products.find((x) => x.id === line.productId);
    if (!p || !p.available) continue;
    const opt = line.upsellId ? (p.upsells ?? []).find((o) => o.id === line.upsellId) : undefined;
    const unitPrice = p.price + (opt?.price ?? 0);
    newItems.push({
      productId: p.id,
      name: line.name ?? (opt ? `${p.name.es} · ${opt.name.es}` : p.name.es),
      qty: Math.max(1, line.qty),
      unitPrice,
      notes: line.notes,
    });
  }
  if (!newItems.length) return NextResponse.json({ error: "empty" }, { status: 400 });

  // Recalculate totals over the full merged item list (existing + new).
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
  return NextResponse.json({ ok: true });
}
