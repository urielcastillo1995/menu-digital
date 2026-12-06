import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { resolveRestaurantId, getActiveRestaurant } from "@/lib/data";
import { stripe, priceId } from "@/lib/stripe";
import { createSubscriptionPreference } from "@/lib/mercadopago";
import { flags, env } from "@/lib/env";
import type { BillingPeriod, PlanId } from "@/lib/types";

// Starts subscription checkout for a plan. Prefers Mercado Pago when
// configured, else Stripe Billing. Returns { url } to redirect to.
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "RESTAURANT_ADMIN") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { plan, period = "monthly" } = (await req.json()) as { plan: PlanId; period?: BillingPeriod };
  const resolvedId = (await resolveRestaurantId(session)) ?? session.restaurantId!;

  // --- Mercado Pago (preferred for Mexico) ---
  if (flags.mercadopago) {
    const url = await createSubscriptionPreference({
      plan, period, restaurantId: resolvedId, email: session.email,
    });
    if (url) return NextResponse.json({ url, processor: "mercadopago" });
    return NextResponse.json({ error: "mercadopago_error" }, { status: 500 });
  }

  // --- Stripe Billing ---
  if (!flags.stripe) {
    return NextResponse.json({ error: "no_processor_configured" }, { status: 400 });
  }
  const price = priceId(plan, period);
  if (!price) {
    return NextResponse.json({ error: "price_not_configured", plan, period }, { status: 400 });
  }

  const sdk = stripe()!;
  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  const restaurant = await getActiveRestaurant(session);
  const base = env.appUrl;

  try {
    const checkout = await sdk.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price, quantity: 1 }],
      customer_email: session.email,
      subscription_data: { trial_period_days: 10 },
      metadata: { restaurantId, plan, period, kind: "subscription" },
      success_url: `${base}/admin/subscription?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/admin/subscription?canceled=1`,
      client_reference_id: restaurant?.slug ?? restaurantId,
    });
    return NextResponse.json({ url: checkout.url });
  } catch (e) {
    return NextResponse.json({ error: "stripe_error", detail: String(e) }, { status: 500 });
  }
}
