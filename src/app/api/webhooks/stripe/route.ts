import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { env, flags } from "@/lib/env";
import { updatePaymentStatus, updateSubscription } from "@/lib/data";
import type { BillingPeriod, PlanId } from "@/lib/types";

// Stripe webhook: the source of truth for payment/subscription state in
// production. Configure the endpoint URL + signing secret in the Stripe
// dashboard (or `stripe listen` locally). Needs the raw request body.
export async function POST(req: NextRequest) {
  const sdk = stripe();
  if (!sdk || !flags.stripe) {
    return NextResponse.json({ error: "stripe_not_configured" }, { status: 400 });
  }
  const sig = req.headers.get("stripe-signature");
  const body = await req.text();

  let event;
  try {
    if (env.stripeWebhookSecret && sig) {
      event = sdk.webhooks.constructEvent(body, sig, env.stripeWebhookSecret);
    } else {
      event = JSON.parse(body); // dev fallback without signature verification
    }
  } catch (e) {
    return NextResponse.json({ error: `signature: ${String(e)}` }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const s = event.data.object as {
      metadata?: Record<string, string>; payment_status?: string;
    };
    const meta = s.metadata ?? {};
    if (meta.kind === "order" && meta.orderId && s.payment_status === "paid") {
      await updatePaymentStatus(meta.orderId, "paid");
    } else if (meta.kind === "subscription" && meta.restaurantId) {
      const next = new Date(); next.setMonth(next.getMonth() + 1);
      await updateSubscription(meta.restaurantId, {
        plan: meta.plan as PlanId,
        period: (meta.period as BillingPeriod) ?? "monthly",
        status: "active",
        nextBilling: next.toISOString().slice(0, 10),
      });
    }
  }

  return NextResponse.json({ received: true });
}
