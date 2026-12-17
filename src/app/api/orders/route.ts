import { NextRequest, NextResponse } from "next/server";
import { getRestaurantBySlug, getProducts, createOrder, logEvent, getRestaurantMpToken, getRestaurantStripeKey } from "@/lib/data";
import { flags, env } from "@/lib/env";
import { stripe, stripeWithKey } from "@/lib/stripe";
import { createOrderPreference, createCardPayment } from "@/lib/mercadopago";
import type {
  Order, OrderItem, OrderStatus, OrderType, PaymentMethod, PaymentProcessor, PaymentStatus, Restaurant,
} from "@/lib/types";

interface Body {
  slug: string;
  type: OrderType;
  items: { productId: string; upsellId?: string; qty: number; notes?: string; name?: string; modifiers?: { groupName: string; optionName: string; price: number }[] }[];
  tipPercent: number;
  paymentMethod: PaymentMethod;
  tableLabel?: string;
  pickupTime?: string;
  partySize?: number;
  deliveryAddress?: string;
  deliveryStreet?: string;
  deliveryNumber?: string;
  deliveryReference?: string;
  deliveryMapsUrl?: string;
  customerName?: string;
  customerPhone?: string;
  // Embedded card payment (Mercado Pago Card Brick): a one-time card token.
  card?: {
    token: string;
    paymentMethodId: string;
    installments?: number;
    issuerId?: string;
    email?: string;
  };
  // Embedded card payment (Stripe Payment Element): the confirmed intent id.
  stripeIntentId?: string;
  // Loyalty reward
  loyaltyRedeemed?: boolean;
  loyaltyDiscount?: number;
  loyaltyCustomerId?: string;
  loyaltyRewardDescription?: string;
}

// Build a readable one-line address from the structured delivery fields.
function composeAddress(b: Body): string | undefined {
  const parts: string[] = [];
  if (b.deliveryStreet?.trim()) parts.push(b.deliveryStreet.trim() + (b.deliveryNumber?.trim() ? ` #${b.deliveryNumber.trim()}` : ""));
  else if (b.deliveryNumber?.trim()) parts.push(`#${b.deliveryNumber.trim()}`);
  if (b.deliveryReference?.trim()) parts.push(`Ref: ${b.deliveryReference.trim()}`);
  const joined = parts.join(" · ");
  return joined || b.deliveryAddress?.trim() || undefined;
}

// Online card payments go through a processor (Stripe/Mercado Pago Connect).
// Here we mark the order appropriately; the processor hook is noted in comments.
function resolvePayment(method: PaymentMethod, processor: PaymentProcessor | undefined) {
  // Real online card capture (Stripe/Mercado Pago). Marked paid only on webhook.
  if (method === "card" && (flags.stripe || flags.mercadopago)) {
    return { status: "pending" as PaymentStatus, processor: (processor ?? "stripe") as PaymentProcessor };
  }
  // Everything else (transfer, cash, cash-on-delivery, and card without a live
  // processor yet): the payment is verified by staff, so it stays "pending"
  // until the order is confirmed / collected. Nothing is auto-charged.
  return { status: "pending" as PaymentStatus, processor: "manual" as PaymentProcessor };
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as Body;
  const restaurant = await getRestaurantBySlug(body.slug);
  if (!restaurant) return NextResponse.json({ error: "not found" }, { status: 404 });

  const products = await getProducts(restaurant.id);
  const items: OrderItem[] = [];
  for (const line of body.items) {
    const p = products.find((x) => x.id === line.productId);
    if (!p || !p.available) continue;
    // Add the upsell/combo surcharge if the diner chose one.
    const opt = line.upsellId ? (p.upsells ?? []).find((o) => o.id === line.upsellId) : undefined;
    const modifierExtra = (line.modifiers ?? []).reduce((s, m) => s + (m.price ?? 0), 0);
    const unitPrice = p.price + (opt?.price ?? 0) + modifierExtra;
    items.push({
      productId: p.id,
      name: line.name ?? (opt ? `${p.name.es} · ${opt.name.es}` : p.name.es),
      qty: Math.max(1, line.qty),
      unitPrice,
      notes: line.notes,
      modifiers: line.modifiers,
    });
  }
  if (!items.length) return NextResponse.json({ error: "empty" }, { status: 400 });

  const subtotal = items.reduce((s, i) => s + i.qty * i.unitPrice, 0);
  const tip = Math.round(subtotal * (body.tipPercent / 100));
  const deliveryFee = body.type === "delivery" ? restaurant.deliveryFee : 0;
  const loyaltyDiscount = (body.loyaltyRedeemed && body.loyaltyDiscount && body.loyaltyDiscount > 0)
    ? Math.min(body.loyaltyDiscount, subtotal) : 0;
  const total = subtotal + tip + deliveryFee - loyaltyDiscount;

  const pay = resolvePayment(body.paymentMethod, restaurant.processor);

  // Every online order (pickup / delivery / "comer aquí" reservation) waits for
  // staff confirmation at Caja before it reaches the kitchen — this blocks
  // prank / fake orders, and a "comer aquí" order is opened as a table there.
  const status: OrderStatus = "pending_confirmation";

  const order: Order = {
    id: `o_${Date.now().toString(36)}`,
    restaurantId: restaurant.id,
    type: body.type,
    status,
    items,
    subtotal,
    tip,
    deliveryFee,
    total,
    currency: restaurant.baseCurrency,
    tableLabel: body.tableLabel,
    pickupTime: body.pickupTime,
    partySize: body.type === "dine_in" ? body.partySize : undefined,
    deliveryAddress: body.type === "delivery" ? composeAddress(body) : body.deliveryAddress,
    deliveryMapsUrl: body.type === "delivery" ? body.deliveryMapsUrl : undefined,
    customerName: body.customerName,
    customerPhone: body.customerPhone,
    loyaltyRedeemed: body.loyaltyRedeemed ?? false,
    loyaltyDiscount: loyaltyDiscount || undefined,
    loyaltyCustomerId: body.loyaltyCustomerId,
    loyaltyRewardDescription: body.loyaltyRewardDescription,
    paymentMethod: body.paymentMethod,
    paymentStatus: pay.status,
    processor: pay.processor,
    createdAt: new Date().toISOString(),
  };

  // Embedded card payment (Card Brick): charge the one-time token with the
  // restaurant's Mercado Pago account. Only persist the order if it's approved,
  // so a rejected card never creates a phantom order.
  if (order.paymentMethod === "card" && body.card) {
    const mpToken = await getRestaurantMpToken(restaurant.id);
    if (!mpToken) return NextResponse.json({ error: "card_unavailable" }, { status: 400 });
    const pay = await createCardPayment({
      token: mpToken,
      cardToken: body.card.token,
      amount: total,
      description: `Pedido ${order.id}`,
      email: body.card.email || body.customerName?.replace(/\s+/g, "").toLowerCase() + "@cliente.salur" || "cliente@salur.app",
      paymentMethodId: body.card.paymentMethodId,
      installments: body.card.installments || 1,
      issuerId: body.card.issuerId,
      externalReference: order.id,
    });
    if (!pay || pay.status !== "approved") {
      return NextResponse.json({ error: "payment_rejected", detail: pay?.statusDetail ?? null }, { status: 402 });
    }
    order.paymentStatus = "paid";
    order.processor = "mercadopago";
    await createOrder(order);
    await logEvent({ restaurantId: restaurant.id, type: "order", payload: { total, type: order.type } });
    return NextResponse.json({ orderId: order.id, paymentStatus: "paid" });
  }

  // Embedded card payment (Stripe Payment Element): the client already confirmed
  // the PaymentIntent. Verify it succeeded for the right amount, then persist paid.
  if (order.paymentMethod === "card" && body.stripeIntentId) {
    const secret = await getRestaurantStripeKey(restaurant.id);
    if (!secret) return NextResponse.json({ error: "card_unavailable" }, { status: 400 });
    try {
      const sdk = stripeWithKey(secret);
      const intent = await sdk.paymentIntents.retrieve(body.stripeIntentId);
      const okAmount = Math.abs((intent.amount ?? 0) - Math.round(total * 100)) < 1;
      if (intent.status !== "succeeded" || !okAmount) {
        return NextResponse.json({ error: "payment_not_confirmed" }, { status: 402 });
      }
    } catch {
      return NextResponse.json({ error: "payment_not_confirmed" }, { status: 402 });
    }
    order.paymentStatus = "paid";
    order.processor = "stripe";
    await createOrder(order);
    await logEvent({ restaurantId: restaurant.id, type: "order", payload: { total, type: order.type } });
    return NextResponse.json({ orderId: order.id, paymentStatus: "paid" });
  }

  await createOrder(order);
  await logEvent({ restaurantId: restaurant.id, type: "order", payload: { total, type: order.type } });

  // For online card payments, send the diner to a hosted checkout. We prefer the
  // restaurant's own Mercado Pago account (money goes to them); fall back to the
  // platform Stripe if configured. Cash / transfer skip this.
  let paymentUrl: string | null = null;
  if (order.paymentMethod === "card") {
    const mpToken = await getRestaurantMpToken(restaurant.id);
    if (mpToken) {
      paymentUrl = await createOrderPreference({
        token: mpToken, orderId: order.id, restaurantId: restaurant.id, slug: body.slug,
        currency: restaurant.baseCurrency,
        items: order.items.map((i) => ({ name: i.name, qty: i.qty, unitPrice: i.unitPrice, notes: i.notes })),
        tip: order.tip, deliveryFee: order.deliveryFee, appUrl: env.appUrl,
      });
    } else if (flags.stripe) {
      paymentUrl = await createOrderCheckout(order, restaurant, body.slug, body.tableLabel);
    }
  }

  return NextResponse.json({ orderId: order.id, paymentStatus: order.paymentStatus, paymentUrl });
}

async function createOrderCheckout(
  order: Order, restaurant: Restaurant, slug: string, tableLabel?: string
): Promise<string | null> {
  const sdk = stripe();
  if (!sdk) return null;
  const currency = restaurant.baseCurrency.toLowerCase();
  const cents = (n: number) => Math.round(n * 100);

  const line_items = order.items.map((i) => ({
    quantity: i.qty,
    price_data: {
      currency,
      unit_amount: cents(i.unitPrice),
      product_data: { name: i.name + (i.notes ? ` (${i.notes})` : "") },
    },
  }));
  if (order.tip > 0) {
    line_items.push({
      quantity: 1,
      price_data: { currency, unit_amount: cents(order.tip), product_data: { name: "Propina" } },
    });
  }
  if (order.deliveryFee > 0) {
    line_items.push({
      quantity: 1,
      price_data: { currency, unit_amount: cents(order.deliveryFee), product_data: { name: "Envío" } },
    });
  }

  const base = env.appUrl;
  const mesaQ = tableLabel ? `&mesa=${encodeURIComponent(tableLabel)}` : "";

  try {
    // Connect model: if the restaurant has connected its own Stripe account,
    // route the money there (destination charge). Otherwise charge directly.
    const session = await sdk.checkout.sessions.create({
      mode: "payment",
      line_items,
      metadata: { orderId: order.id, restaurantId: restaurant.id, kind: "order" },
      success_url: `${base}/r/${slug}/order/${order.id}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/r/${slug}/cart?canceled=1${mesaQ}`,
      ...(restaurant.processor === "stripe" && (restaurant as unknown as { stripeAccountId?: string }).stripeAccountId
        ? {
            payment_intent_data: {
              application_fee_amount: 0,
              transfer_data: { destination: (restaurant as unknown as { stripeAccountId?: string }).stripeAccountId! },
            },
          }
        : {}),
    });
    return session.url;
  } catch {
    return null;
  }
}
