"use client";

import { useState } from "react";
import type { BillingPeriod, PlanId } from "@/lib/types";

export default function PlanSwitcher({
  planId, currentPlan, stripeReady, label,
}: {
  planId: PlanId;
  currentPlan: PlanId;
  stripeReady: boolean;
  label: string;
}) {
  const [period, setPeriod] = useState<BillingPeriod>("monthly");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const isCurrent = planId === currentPlan;

  async function start() {
    setLoading(true);
    setErr("");
    try {
      const res = await fetch("/api/checkout/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: planId, period }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        setErr(data.error === "price_not_configured" ? "Falta configurar el precio" : "No disponible");
      }
    } catch {
      setErr("Error");
    } finally {
      setLoading(false);
    }
  }

  if (isCurrent) {
    return (
      <button disabled className="mt-3 w-full cursor-default rounded-full border border-[#E8552A] py-2 text-xs font-semibold text-[#E8552A]">
        Plan actual
      </button>
    );
  }

  if (!stripeReady) {
    return (
      <button disabled title="Configura Stripe para activar el cobro"
        className="mt-3 w-full cursor-not-allowed rounded-full border border-neutral-200 py-2 text-xs text-neutral-400">
        {label} (configura Stripe)
      </button>
    );
  }

  return (
    <div className="mt-3">
      <div className="mb-1 flex overflow-hidden rounded-full border border-neutral-200 text-[11px]">
        <button onClick={() => setPeriod("monthly")} className={`flex-1 py-1 ${period === "monthly" ? "bg-[#E8552A] text-white" : "text-neutral-500"}`}>Mensual</button>
        <button onClick={() => setPeriod("annual")} className={`flex-1 py-1 ${period === "annual" ? "bg-[#E8552A] text-white" : "text-neutral-500"}`}>Anual</button>
      </div>
      <button onClick={start} disabled={loading}
        className="w-full rounded-full bg-[#E8552A] py-2 text-xs font-semibold text-white disabled:opacity-50">
        {loading ? "…" : label}
      </button>
      {err && <p className="mt-1 text-[11px] text-red-500">{err}</p>}
    </div>
  );
}
