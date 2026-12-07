import { requireAccess } from "@/lib/admin-auth";
import { getRestaurants, getSubscription, resolveRestaurantId, getActiveRestaurant, updateSubscription, getEffectivePlans } from "@/lib/data";

import { formatMoney } from "@/lib/currency";
import { stripe, hasPrice } from "@/lib/stripe";
import { getPayment, parseRef } from "@/lib/mercadopago";
import { flags } from "@/lib/env";
import AdminShell from "@/components/admin/AdminShell";
import PlanSwitcher from "@/components/admin/PlanSwitcher";
import type { BillingPeriod, PlanId } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function SubscriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string; canceled?: string; mp?: string; payment_id?: string; external_reference?: string; status?: string }>;
}) {
  const session = await requireAccess("subscription");
  const sp = await searchParams;
  const { session_id } = sp;
  let activated = false;

  // Returning from Mercado Pago Checkout Pro: confirm and activate the plan.
  if (sp.mp && flags.mercadopago && (sp.payment_id || sp.status === "approved")) {
    const payment = sp.payment_id ? await getPayment(sp.payment_id) : null;
    const approved = payment ? payment.status === "approved" : sp.status === "approved";
    const ref = parseRef(payment?.external_reference ?? sp.external_reference);
    if (approved && ref) {
      const next = new Date();
      next.setMonth(next.getMonth() + (ref.period === "annual" ? 12 : 1));
      await updateSubscription(ref.restaurantId, {
        plan: ref.plan, period: ref.period, status: "active",
        nextBilling: next.toISOString().slice(0, 10),
      });
      activated = true;
    }
  }

  // Returning from Stripe subscription checkout: activate the plan.
  if (session_id && flags.stripe) {
    const sdk = stripe();
    if (sdk) {
      try {
        const cs = await sdk.checkout.sessions.retrieve(session_id);
        if ((cs.status === "complete" || cs.payment_status === "paid") && cs.metadata?.kind === "subscription") {
          const rid = (await resolveRestaurantId(session)) ?? session.restaurantId!;
          const next = new Date(); next.setMonth(next.getMonth() + 1);
          await updateSubscription(rid, {
            plan: cs.metadata.plan as PlanId,
            period: (cs.metadata.period as BillingPeriod) ?? "monthly",
            status: "active",
            nextBilling: next.toISOString().slice(0, 10),
          });
        }
      } catch {
        /* ignore */
      }
    }
  }

  const restaurants = await getRestaurants();
  const r = (await getActiveRestaurant(session)) ?? restaurants[0];
  const sub = await getSubscription(r.id);
  const effectivePlans = await getEffectivePlans();
  const plan = effectivePlans[sub.plan];
  const mpReady = flags.mercadopago;
  const processorName = mpReady ? "Mercado Pago" : flags.stripe ? "Stripe Billing" : null;

  return (
    <AdminShell role={session.role} permissions={session.permissions} name={session.name} restaurantName={r.name} slug={r.slug} active="/admin/subscription">
      <h1 className="mb-4 text-2xl font-bold">Suscripción</h1>

      {(session_id || activated) && (
        <p className="mb-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">✓ Suscripción activada.</p>
      )}
      {sp.canceled && (
        <p className="mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-700">Pago cancelado. Puedes intentarlo de nuevo.</p>
      )}

      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-neutral-400">Plan actual</p>
            <p className="text-2xl font-black">{plan.name}</p>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${sub.status === "active" ? "bg-emerald-50 text-emerald-700" : sub.status === "trialing" ? "bg-blue-50 text-blue-700" : "bg-amber-50 text-amber-700"}`}>
            {{ active: "Activa", trialing: "Trial", past_due: "Vencida", canceled: "Cancelada", limited: "Limitada" }[sub.status] ?? sub.status}
          </span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <div><p className="text-xs text-neutral-400">Periodicidad</p><p>{sub.period === "monthly" ? "Mensual" : "Anual"}</p></div>
          <div><p className="text-xs text-neutral-400">Precio</p><p>{formatMoney(sub.period === "monthly" ? plan.priceMonthly : plan.priceAnnual, "MXN")}</p></div>
          <div>
            <p className="text-xs text-neutral-400">{sub.status === "trialing" ? "Trial hasta" : "Próximo cobro"}</p>
            <p>{sub.nextBilling ?? sub.trialEnd ?? "—"}</p>
          </div>
        </div>
      </div>

      <h2 className="mb-2 mt-6 font-semibold">Cambiar de plan</h2>
      <div className="grid gap-3 md:grid-cols-3">
        {Object.values(effectivePlans).map((p) => (
          <div key={p.id} className={`rounded-2xl border bg-white p-4 ${p.id === sub.plan ? "border-[#E8552A]" : "border-neutral-200"}`}>
            <div className="flex items-center justify-between">
              <h3 className="font-bold">{p.name}</h3>
              {p.id === sub.plan && <span className="text-xs font-semibold text-[#E8552A]">Actual</span>}
            </div>
            <p className="mt-1 text-xl font-black">{formatMoney(p.priceMonthly, "MXN")}<span className="text-xs font-normal text-neutral-400">/mes</span></p>
            <ul className="mt-2 space-y-1 text-xs text-neutral-600">
              <li>{p.maxProducts === null ? "Productos ilimitados" : `${p.maxProducts} productos`}</li>
              <li>{p.languages} idiomas · {p.video ? "video" : "sin video"}</li>
              <li>Chatbot: {p.chatbot}</li>
            </ul>
            <PlanSwitcher
              planId={p.id}
              currentPlan={sub.plan}
              stripeReady={mpReady || (flags.stripe && hasPrice(p.id, "monthly"))}
              label="Seleccionar plan"
            />
          </div>
        ))}
      </div>

      <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-700">
        💳 {processorName
          ? `El cobro de la suscripción usa ${processorName}. Al elegir un plan irás al checkout seguro.`
          : "Configura Mercado Pago (MERCADOPAGO_ACCESS_TOKEN) o Stripe para activar el cobro de la suscripción."}
      </p>
    </AdminShell>
  );
}
