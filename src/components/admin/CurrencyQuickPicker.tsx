"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { CurrencyCode } from "@/lib/types";
import { CURRENCIES } from "@/lib/currency";

export default function CurrencyQuickPicker({ current }: { current: CurrencyCode }) {
  const router = useRouter();
  const [value, setValue] = useState<CurrencyCode>(current);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function change(next: CurrencyCode) {
    setValue(next);
    setSaved(false);
    setSaving(true);
    try {
      await fetch("/api/admin/restaurant", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseCurrency: next }),
      });
      setSaved(true);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">💱 Moneda del menú</p>
          <p className="text-xs text-neutral-500">
            Moneda en la que muestras los precios a tus comensales.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {saving && <span className="text-xs text-neutral-400">Guardando…</span>}
          {saved && !saving && <span className="text-xs text-emerald-600">✓</span>}
          <select
            value={value}
            onChange={(e) => change(e.target.value as CurrencyCode)}
            disabled={saving}
            className="rounded-xl border border-neutral-200 px-3 py-2 text-sm font-semibold text-neutral-900 disabled:opacity-50"
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.symbol} {c.code} — {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
