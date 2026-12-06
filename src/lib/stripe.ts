import Stripe from "stripe";
import { env, flags } from "./env";
import type { BillingPeriod, PlanId } from "./types";

// Single Stripe client (server-only). Null in demo mode (no secret key).
let _stripe: Stripe | null = null;
export function stripe(): Stripe | null {
  if (!flags.stripe) return null;
  if (!_stripe) {
    // Use the SDK's pinned API version (omit to avoid literal-type mismatch).
    _stripe = new Stripe(env.stripeSecret!);
  }
  return _stripe;
}

/** A Stripe client built from a specific (restaurant) secret key. */
export function stripeWithKey(secretKey: string): Stripe {
  return new Stripe(secretKey);
}

export function priceId(plan: PlanId, period: BillingPeriod): string | undefined {
  return env.stripePrices[plan]?.[period];
}

/** True when the plan's price IDs are configured for subscription checkout. */
export function hasPrice(plan: PlanId, period: BillingPeriod): boolean {
  return Boolean(priceId(plan, period));
}
