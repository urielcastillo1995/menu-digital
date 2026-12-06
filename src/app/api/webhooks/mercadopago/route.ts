import { NextRequest, NextResponse } from "next/server";
import { getPayment, getPaymentWithToken, parseRef } from "@/lib/mercadopago";
import { updateSubscription, updatePaymentStatus, getRestaurantMpToken } from "@/lib/data";
import { flags } from "@/lib/env";

// Mercado Pago webhook (IPN). Configure the URL in your MP dashboard.
// Receives { type, data: { id } } (or ?type=&data.id= in the query).
// Diner order payments carry ?rid=<restaurantId>&kind=order so we can verify
// them with that restaurant's own token and mark the order paid.
export async function POST(req: NextRequest) {
  const rid = req.nextUrl.searchParams.get("rid");
  const kind = req.nextUrl.searchParams.get("kind");

  let type: string | null = req.nextUrl.searchParams.get("type");
  let id: string | null = req.nextUrl.searchParams.get("data.id");
  try {
    const body = await req.json();
    type = type ?? body?.type ?? body?.action;
    id = id ?? body?.data?.id;
  } catch {
    /* query-only notification */
  }

  const isPayment = type === "payment" || Boolean(type?.includes("payment"));

  // --- Diner order payment (restaurant's own Mercado Pago account) ----------
  if (rid && (kind === "order" || !kind)) {
    if (isPayment && id) {
      const token = await getRestaurantMpToken(rid);
      if (token) {
        const payment = await getPaymentWithToken(String(id), token);
        // external_reference is the order id we set when creating the preference.
        if (payment?.status === "approved" && payment.external_reference) {
          await updatePaymentStatus(payment.external_reference, "paid");
        }
      }
    }
    return NextResponse.json({ received: true });
  }

  // --- Platform subscription payment (Salur's own MP account) ----------------
  if (!flags.mercadopago) {
    return NextResponse.json({ error: "mp_not_configured" }, { status: 400 });
  }
  if (isPayment && id) {
    const payment = await getPayment(String(id));
    const ref = parseRef(payment?.external_reference);
    if (payment?.status === "approved" && ref) {
      const next = new Date();
      next.setMonth(next.getMonth() + (ref.period === "annual" ? 12 : 1));
      await updateSubscription(ref.restaurantId, {
        plan: ref.plan, period: ref.period, status: "active",
        nextBilling: next.toISOString().slice(0, 10),
      });
    }
  }

  return NextResponse.json({ received: true });
}
