import { requireAccess } from "@/lib/admin-auth";
import { getRestaurants, getSubscription, resolveRestaurantId, getActiveRestaurant, updateSubscription, getEffectivePlans } from "@/lib/data";
import { formatMoney } from "@/lib/currency";
import { stripe, hasPrice } from "@/lib/stripe";
import { getPayment, parseRef } from "@/lib/mercadopago";
import { flags } from "@/lib/env";
import AdminShell from "@/components/admin/AdminShell";
import PlanSwitcher from "@/components/admin/PlanSwitcher";
import { PLAN_FEATURES, TRIAL_DAYS } from "@/lib/plans";
import type { BillingPeriod, PlanId } from "@/lib/types";

export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<string, string> = {
  active: "Activa",
  trialing: "Prueba gratuita",
  past_due: "Vencida",
  canceled: "Cancelada",
  limited: "Limitada",
};

const STATUS_COLOR: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-700",
  trialing: "bg-blue-50 text-blue-700",
  past_due: "bg-red-50 text-red-700",
  canceled: "bg-neutral-100 text-neutral-500",
  limited: "bg-amber-50 text-amber-700",
};

const FEATURE_ICONS: Record<string, string> = {
  menu: "🍽️",
  orders: "📦",
  loyalty: "⭐",
  management: "📊",
};

const FEATURE_TITLES: Record<string, string> = {
  menu: "Menú digital",
  orders: "Tipos de pedido",
  loyalty: "Fidelización",
  management: "Gestión y analítica",
};

export default async function SubscriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string; canceled?: string; mp?: string; payment_id?: string; external_reference?: string; status?: string }>;
}) {
  const session = await requireAccess("subscription");
  const sp = await searchParams;
  let activated = false;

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

  if (sp.session_id && flags.stripe) {
    const sdk = stripe();
    if (sdk) {
      try {
        const cs = await sdk.checkout.sessions.retrieve(sp.session_id);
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
      } catch { /* ignore */ }
    }
  }

  const restaurants = await getRestaurants();
  const r = (await getActiveRestaurant(session)) ?? restaurants[0];
  const sub = await getSubscription(r.id);
  const effectivePlans = await getEffectivePlans();
  const plan = effectivePlans[sub.plan];
  const mpReady = flags.mercadopago;
  const processorName = mpReady ? "Mercado Pago" : flags.stripe ? "Stripe" : null;
  const isActive = sub.status === "active" || sub.status === "trialing";
  const statusLabel = STATUS_LABEL[sub.status] ?? sub.status;
  const statusColor = STATUS_COLOR[sub.status] ?? "bg-neutral-100 text-neutral-500";

  return (
    <AdminShell role={session.role} permissions={session.permissions} name={session.name} restaurantName={r.name} slug={r.slug} active="/admin/subscription">
      {/* Notifications */}
      {(sp.session_id || activated) && (
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700">
          <span className="text-lg">✅</span>
          <span>¡Suscripción activada! Bienvenido a MenuDigital Pro.</span>
        </div>
      )}
      {sp.canceled && (
        <div className="mb-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-700">
          Pago cancelado. Puedes intentarlo de nuevo cuando quieras.
        </div>
      )}

      {/* Hero header */}
      <div className="mb-6">
        <h1 className="text-2xl font-black text-neutral-800">Suscripción</h1>
        <p className="text-sm text-neutral-400">Gestiona tu plan y facturación</p>
      </div>

      {/* Current status card */}
      <div className="mb-6 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        <div className="flex items-start justify-between p-5">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-neutral-400">Plan actual</p>
            <p className="mt-1 text-3xl font-black text-neutral-900">{plan.name}</p>
            <p className="mt-0.5 text-sm text-neutral-500">
              {formatMoney(sub.period === "annual" ? plan.priceAnnual : plan.priceMonthly, "MXN")}
              {sub.period === "annual" ? "/año" : "/mes"}
            </p>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusColor}`}>
            {statusLabel}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-px border-t border-neutral-100 bg-neutral-100 sm:grid-cols-3">
          <div className="bg-white px-5 py-4">
            <p className="text-xs text-neutral-400">{sub.status === "trialing" ? "Trial hasta" : "Próximo cobro"}</p>
            <p className="mt-0.5 font-semibold text-neutral-800">{sub.nextBilling ?? sub.trialEnd ?? "—"}</p>
          </div>
          <div className="bg-white px-5 py-4">
            <p className="text-xs text-neutral-400">Periodicidad</p>
            <p className="mt-0.5 font-semibold text-neutral-800">{sub.period === "annual" ? "Anual" : "Mensual"}</p>
          </div>
          <div className="bg-white px-5 py-4">
            <p className="text-xs text-neutral-400">Productos</p>
            <p className="mt-0.5 font-semibold text-neutral-800">Ilimitados</p>
          </div>
        </div>

        {!isActive && (
          <div className="border-t border-neutral-100 bg-gradient-to-r from-orange-50 to-amber-50 p-5">
            <p className="text-sm font-semibold text-orange-700">
              {sub.status === "limited" ? "Tu plan está limitado." : "Tu suscripción no está activa."}
              {" "}Activa el plan para acceder a todas las funciones.
            </p>
          </div>
        )}
      </div>

      {/* Plan card */}
      <div className="mb-6 overflow-hidden rounded-2xl border-2 border-orange-500 bg-white shadow-sm">
        {/* Top badge */}
        <div className="bg-orange-500 px-5 py-2 text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-white">Todo incluido · {TRIAL_DAYS} días gratis</span>
        </div>

        <div className="p-5">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-2xl font-black text-neutral-900">{plan.name}</p>
              <p className="text-sm text-neutral-500">Todo lo que necesitas para digitalizar tu restaurante</p>
            </div>
            <div className="text-right">
              <p className="text-3xl font-black text-orange-500">{formatMoney(plan.priceMonthly, "MXN")}</p>
              <p className="text-xs text-neutral-400">/mes · sin contrato</p>
            </div>
          </div>

          {/* Features grid */}
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {(Object.keys(PLAN_FEATURES) as (keyof typeof PLAN_FEATURES)[]).map((section) => (
              <div key={section} className="rounded-xl bg-neutral-50 p-4">
                <p className="mb-2 text-xs font-bold uppercase tracking-widest text-neutral-500">
                  {FEATURE_ICONS[section]} {FEATURE_TITLES[section]}
                </p>
                <ul className="space-y-1.5">
                  {PLAN_FEATURES[section].map((feat) => (
                    <li key={feat} className="flex items-start gap-2 text-sm text-neutral-700">
                      <span className="mt-0.5 shrink-0 text-emerald-500">✓</span>
                      {feat}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* CTA */}
          <div className="mt-5">
            {sub.status === "active" ? (
              <div className="rounded-xl bg-emerald-50 p-4 text-center text-sm font-semibold text-emerald-700">
                ✅ Tu suscripción está activa
              </div>
            ) : (
              <PlanSwitcher
                planId="pro"
                currentPlan={sub.plan}
                stripeReady={mpReady || (flags.stripe && hasPrice("pro", "monthly"))}
                label={sub.status === "trialing" ? `Continuar después del trial (${formatMoney(plan.priceMonthly, "MXN")}/mes)` : `Activar por ${formatMoney(plan.priceMonthly, "MXN")}/mes`}
              />
            )}
          </div>
        </div>
      </div>

      {/* FAQ */}
      <div className="mb-6 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 font-bold text-neutral-800">Preguntas frecuentes</h2>
        <div className="space-y-4">
          {[
            { q: "¿Puedo cancelar cuando quiera?", a: "Sí, sin contratos ni penalizaciones. Cancelas cuando quieras desde este panel." },
            { q: `¿Cómo funcionan los ${TRIAL_DAYS} días gratis?`, a: `Tienes ${TRIAL_DAYS} días completos con todas las funciones sin cargos. Al terminar el trial decides si continúas.` },
            { q: "¿Cuántos productos puedo agregar?", a: "Productos y categorías ilimitadas. Sin límites en ningún plan." },
            { q: "¿Necesito instalar algo?", a: "No. Todo funciona desde el navegador — tu menú digital, el panel de administración y la caja." },
            { q: "¿Qué métodos de pago aceptan?", a: "Mercado Pago y tarjeta de crédito/débito a través de Stripe." },
          ].map(({ q, a }) => (
            <div key={q} className="border-b border-neutral-100 pb-4 last:border-0 last:pb-0">
              <p className="font-semibold text-neutral-800">{q}</p>
              <p className="mt-1 text-sm text-neutral-500">{a}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Processor note */}
      {processorName && (
        <p className="text-xs text-neutral-400">
          💳 El cobro usa {processorName}. Al activar serás redirigido al checkout seguro.
        </p>
      )}
    </AdminShell>
  );
}
