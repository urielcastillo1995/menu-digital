"use client";

import { useState } from "react";
import { formatMoney } from "@/lib/currency";
import type { CurrencyCode } from "@/lib/types";

const WD_SHORT = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]; // Mon=0
const WD_FULL = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const MONTHS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

interface OrderLite { createdAt: string; total: number }

export default function SalesBreakdown({ orders, currency }: { orders: OrderLite[]; currency: CurrencyCode }) {
  // By weekday (Mon=0 … Sun=6)
  const wd = Array.from({ length: 7 }, () => ({ count: 0, total: 0 }));
  for (const o of orders) {
    const d = new Date(o.createdAt);
    if (isNaN(d.getTime())) continue;
    const idx = (d.getDay() + 6) % 7;
    wd[idx].count++;
    wd[idx].total += o.total;
  }
  const maxWd = Math.max(1, ...wd.map((x) => x.total));

  // By month (most recent first)
  const monthMap = new Map<string, { count: number; total: number; label: string }>();
  for (const o of orders) {
    const d = new Date(o.createdAt);
    if (isNaN(d.getTime())) continue;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
    const e = monthMap.get(key) ?? { count: 0, total: 0, label };
    e.count++;
    e.total += o.total;
    monthMap.set(key, e);
  }
  const months = [...monthMap.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([, v]) => v);
  const maxMonth = Math.max(1, ...months.map((m) => m.total));

  const [sel, setSel] = useState((new Date().getDay() + 6) % 7);
  const money = (n: number) => formatMoney(n, currency);

  return (
    <div className="mt-5 grid gap-4 lg:grid-cols-2">
      {/* Ventas por día de la semana */}
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold">Ventas por día</h2>
        <div className="flex gap-1">
          {WD_SHORT.map((w, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setSel(i)}
              className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition-colors ${sel === i ? "bg-[#E8552A] text-white" : "bg-neutral-100 text-neutral-500 hover:bg-neutral-200"}`}
            >
              {w}
            </button>
          ))}
        </div>

        <div className="mt-4 text-center">
          <p className="text-xs text-neutral-400">{WD_FULL[sel]}</p>
          <p className="mt-0.5 text-3xl font-black">{money(wd[sel].total)}</p>
          <p className="text-xs text-neutral-500">{wd[sel].count} pedido{wd[sel].count === 1 ? "" : "s"}</p>
        </div>

        <div className="mt-4 flex h-24 items-end gap-1.5">
          {wd.map((x, i) => (
            <button key={i} type="button" onClick={() => setSel(i)} className="flex flex-1 flex-col items-center gap-1" title={money(x.total)}>
              <div className="flex w-full flex-1 items-end">
                <div
                  className="w-full rounded-t transition-all"
                  style={{ height: `${Math.max(3, (x.total / maxWd) * 100)}%`, background: sel === i ? "#E8552A" : "rgba(232,85,42,0.4)" }}
                />
              </div>
              <span className={`text-[10px] ${sel === i ? "font-bold text-[#E8552A]" : "text-neutral-400"}`}>{WD_SHORT[i]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Ventas por mes */}
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold">Ventas por mes</h2>
        {months.length === 0 && <p className="text-sm text-neutral-400">Aún sin datos de pedidos.</p>}
        <ul className="space-y-2.5">
          {months.map((m) => (
            <li key={m.label}>
              <div className="flex justify-between text-sm">
                <span>{m.label}</span>
                <span className="font-semibold">{money(m.total)}</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-neutral-100">
                <div className="h-2 rounded-full bg-[#1F6F54]" style={{ width: `${(m.total / maxMonth) * 100}%` }} />
              </div>
              <p className="mt-0.5 text-[11px] text-neutral-400">{m.count} pedido{m.count === 1 ? "" : "s"}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
