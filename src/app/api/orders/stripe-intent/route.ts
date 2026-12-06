import { NextRequest, NextResponse } from "next/server";
import { getRestaurantBySlug, getProducts, getRestaurantStripeKey } from "@/lib/data";
import { stripeWithKey } from "@/lib/stripe";
import type { OrderType } from "@/lib/types";

interface Body {
  slug: string;
  type: OrderType;
  items: { productId: string; upsellId?: string; qty: number }[];
  tipPercent: number;
}

// Create a Stripe PaymentIntent for the order amount (computed server-side) and
// return its client secret so the embedded Payment Element can confirm it.
export async function POST(req: NextRequest) {
  const body = (await req.json()) as Body;
  const restaurant = await getRestaurantBySlug(body.slug);
  if (!restaurant) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const secret = await getRestaurantStripeKey(restaurant.id);
  if (!secret) return NextResponse.json({ error: "stripe_unavailable" }, { status: 400 });

  const products = await getProducts(restaurant.id);
  let subtotal = 0;
  for (const line of body.items) {
    const p = products.find((x) => x.id === line.productId);
    if (!p || !p.available) continue;
    const opt = line.upsellId ? (p.upsells ?? []).find((o) => o.id === line.upsellId) : undefined;
    subtotal += (p.price + (opt?.price ?? 0)) * Math.max(1, line.qty);
  }
  if (subtotal <= 0) return NextResponse.json({ error: "empty" }, { status: 400 });

  const tip = Math.round(subtotal * (body.tipPercent / 100));
  const deliveryFee = body.type === "delivery" ? restaurant.deliveryFee : 0;
  const total = subtotal + tip + deliveryFee;
  const amountCents = Math.round(total * 100);

  try {
    const sdk = stripeWithKey(secret);
    const intent = await sdk.paymentIntents.create({
      amount: amountCents,
      currency: restaurant.baseCurrency.toLowerCase(),
      automatic_payment_methods: { enabled: true },
      metadata: { restaurantId: restaurant.id, slug: body.slug, kind: "order" },
    });
    return NextResponse.json({ clientSecret: intent.client_secret, intentId: intent.id, amount: total });
  } catch (e) {
    return NextResponse.json({ error: "intent_failed", detail: String(e) }, { status: 500 });
  }
}
