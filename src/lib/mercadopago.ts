import { env, flags } from "./env";
import { PLANS } from "./plans";
import type { BillingPeriod, PlanId } from "./types";

// Mercado Pago via REST (no SDK dependency). Used for subscription billing
// (restaurant → Salur) with Checkout Pro. Null token ⇒ demo mode.

const MP_API = "https://api.mercadopago.com";

function authHeaders() {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${env.mercadopagoToken}`,
  };
}

interface PreferenceResult {
  id: string;
  init_point: string;
  sandbox_init_point?: string;
}

/** Create a Checkout Pro preference for a plan; returns the redirect URL. */
export async function createSubscriptionPreference(opts: {
  plan: PlanId;
  period: BillingPeriod;
  restaurantId: string;
  email?: string;
}): Promise<string | null> {
  if (!flags.mercadopago) return null;
  const p = PLANS[opts.plan as keyof typeof PLANS] ?? PLANS["pro"];
  const amount = opts.period === "monthly" ? p.priceMonthly : p.priceAnnual;
  const base = env.appUrl;

  // Mercado Pago rejects auto_return with localhost back_urls; enable it only
  // for a public URL (production). In dev the diner returns via "Volver al sitio".
  const isPublic = /^https?:\/\/(?!localhost|127\.0\.0\.1)/.test(base);

  const body = {
    items: [
      {
        id: `${opts.plan}_${opts.period}`,
        title: `Salur ${p.name} · ${opts.period === "monthly" ? "Mensual" : "Anual"}`,
        quantity: 1,
        unit_price: amount,
        currency_id: "MXN",
      },
    ],
    payer: opts.email ? { email: opts.email } : undefined,
    back_urls: {
      success: `${base}/admin/subscription?mp=1`,
      failure: `${base}/admin/subscription?canceled=1`,
      pending: `${base}/admin/subscription?mp=pending`,
    },
    ...(isPublic ? { auto_return: "approved" } : {}),
    external_reference: `${opts.restaurantId}:${opts.plan}:${opts.period}`,
    metadata: { kind: "subscription", ...opts },
    statement_descriptor: "SALUR",
  };

  try {
    const res = await fetch(`${MP_API}/checkout/preferences`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(body),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as PreferenceResult;
    // Test credentials still return a usable init_point.
    return data.init_point || data.sandbox_init_point || null;
  } catch {
    return null;
  }
}

export interface MpPayment {
  status: string; // approved | pending | rejected | ...
  external_reference?: string;
  metadata?: Record<string, unknown>;
}

/** Fetch a payment to confirm it was approved. */
export async function getPayment(paymentId: string): Promise<MpPayment | null> {
  if (!flags.mercadopago) return null;
  try {
    const res = await fetch(`${MP_API}/v1/payments/${paymentId}`, { headers: authHeaders() });
    if (!res.ok) return null;
    return (await res.json()) as MpPayment;
  } catch {
    return null;
  }
}

// --- Diner order payments (restaurant's own Mercado Pago account) -----------

interface OrderLine { name: string; qty: number; unitPrice: number; notes?: string }

/**
 * Create a Checkout Pro preference for a diner order using the RESTAURANT's own
 * access token (money goes to the restaurant). Returns the redirect URL.
 */
export async function createOrderPreference(opts: {
  token: string;
  orderId: string;
  restaurantId: string;
  slug: string;
  currency: string;
  items: OrderLine[];
  tip?: number;
  deliveryFee?: number;
  appUrl: string;
}): Promise<string | null> {
  const base = opts.appUrl;
  const isPublic = /^https?:\/\/(?!localhost|127\.0\.0\.1)/.test(base);

  const items = opts.items.map((i) => ({
    title: i.name + (i.notes ? ` (${i.notes})` : ""),
    quantity: i.qty,
    unit_price: i.unitPrice,
    currency_id: opts.currency,
  }));
  if (opts.tip && opts.tip > 0) items.push({ title: "Propina", quantity: 1, unit_price: opts.tip, currency_id: opts.currency });
  if (opts.deliveryFee && opts.deliveryFee > 0) items.push({ title: "Envío", quantity: 1, unit_price: opts.deliveryFee, currency_id: opts.currency });

  const body = {
    items,
    back_urls: {
      success: `${base}/r/${opts.slug}/order/${opts.orderId}?mp=1`,
      failure: `${base}/r/${opts.slug}/order/${opts.orderId}?mp=failed`,
      pending: `${base}/r/${opts.slug}/order/${opts.orderId}?mp=pending`,
    },
    ...(isPublic ? { auto_return: "approved" } : {}),
    external_reference: opts.orderId,
    notification_url: `${base}/api/webhooks/mercadopago?rid=${opts.restaurantId}&kind=order`,
    metadata: { kind: "order", orderId: opts.orderId, restaurantId: opts.restaurantId },
    statement_descriptor: "SALUR",
  };

  try {
    const res = await fetch(`${MP_API}/checkout/preferences`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${opts.token}` },
      body: JSON.stringify(body),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as PreferenceResult;
    return data.init_point || data.sandbox_init_point || null;
  } catch {
    return null;
  }
}

/**
 * Charge a card using a token produced by the embedded Card Payment Brick.
 * The raw card data never touches our server — only the one-time token does.
 * Returns the payment status ("approved" | "rejected" | "in_process" | ...).
 */
export async function createCardPayment(opts: {
  token: string;              // restaurant access token
  cardToken: string;          // one-time card token from the Brick
  amount: number;
  description: string;
  email: string;
  paymentMethodId: string;    // e.g. "visa", "master"
  installments: number;
  issuerId?: string;
  externalReference: string;  // our order id
}): Promise<{ status: string; statusDetail?: string; id?: number } | null> {
  try {
    const res = await fetch(`${MP_API}/v1/payments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${opts.token}`,
        "X-Idempotency-Key": opts.externalReference,
      },
      body: JSON.stringify({
        transaction_amount: Number(opts.amount),
        token: opts.cardToken,
        description: opts.description,
        installments: opts.installments || 1,
        payment_method_id: opts.paymentMethodId,
        issuer_id: opts.issuerId,
        external_reference: opts.externalReference,
        payer: { email: opts.email },
      }),
    });
    const data = await res.json();
    if (!res.ok) return { status: "error", statusDetail: data?.message };
    return { status: data.status, statusDetail: data.status_detail, id: data.id };
  } catch {
    return null;
  }
}

/** Fetch a payment using a specific (restaurant) token. */
export async function getPaymentWithToken(paymentId: string, token: string): Promise<MpPayment | null> {
  try {
    const res = await fetch(`${MP_API}/v1/payments/${paymentId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    return (await res.json()) as MpPayment;
  } catch {
    return null;
  }
}

/** Parse "restaurantId:plan:period" from an external_reference. */
export function parseRef(ref?: string): { restaurantId: string; plan: PlanId; period: BillingPeriod } | null {
  if (!ref) return null;
  const [restaurantId, plan, period] = ref.split(":");
  if (!restaurantId || !plan) return null;
  return { restaurantId, plan: plan as PlanId, period: (period as BillingPeriod) || "monthly" };
}
