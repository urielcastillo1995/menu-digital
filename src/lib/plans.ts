import type { PlanDef, PlanId } from "./types";

// Tentative pricing (MXN). Annual ≈ 2 months free.
export const PLANS: Record<PlanId, PlanDef> = {
  basico: {
    id: "basico",
    name: "Básico",
    priceMonthly: 399,
    priceAnnual: 3990,
    maxProducts: 30,
    video: false,
    languages: 2,
    currencyConverter: false,
    chatbot: "none",
    analytics: "basic",
    branches: 1,
    customDomain: false,
    support: "Email",
  },
  pro: {
    id: "pro",
    name: "Pro",
    priceMonthly: 799,
    priceAnnual: 7990,
    maxProducts: null,
    video: true,
    languages: 5,
    currencyConverter: true,
    chatbot: "basic",
    analytics: "full",
    branches: 1,
    customDomain: false,
    support: "Prioritario",
  },
  premium: {
    id: "premium",
    name: "Premium",
    priceMonthly: 1499,
    priceAnnual: 14990,
    maxProducts: null,
    video: true,
    languages: 5,
    currencyConverter: true,
    chatbot: "advanced",
    analytics: "export",
    branches: "multi",
    customDomain: true,
    support: "Dedicado",
  },
};

export const PLAN_LIST = Object.values(PLANS);

/** Capabilities gated by a restaurant's plan. */
export function planCaps(plan: PlanId) {
  const p = PLANS[plan];
  return {
    video: p.video,
    maxLanguages: p.languages,
    currencyConverter: p.currencyConverter,
    chatbot: p.chatbot,
    unlimitedProducts: p.maxProducts === null,
    maxProducts: p.maxProducts,
    analytics: p.analytics,
  };
}
