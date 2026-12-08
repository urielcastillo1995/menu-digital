import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { createOrder, resolveRestaurantId } from "@/lib/data";
import type { Order, OrderItem, PaymentMethod, CurrencyCode } from "@/lib/types";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || session.restaurantId === null)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  const body = await req.json() as {
    items: OrderItem[];
    paymentMethod: PaymentMethod;
    currency: CurrencyCode;
    customerName?: string;
  };

  const subtotal = body.items.reduce((s, i) => s + i.qty * i.unitPrice, 0);
  const now = new Date().toISOString();
  const id = "o_" + Math.random().toString(36).slice(2, 10);

  const order: Order = {
    id,
    restaurantId,
    type: "walk_in",
    status: "delivered",
    items: body.items,
    subtotal,
    tip: 0,
    deliveryFee: 0,
    total: subtotal,
    currency: body.currency,
    customerName: body.customerName || "Venta en caja",
    paymentMethod: body.paymentMethod,
    paymentStatus: "paid",
    processor: "manual",
    createdAt: now,
  };

  await createOrder(order);
  return NextResponse.json({ ok: true, orderId: id });
}
