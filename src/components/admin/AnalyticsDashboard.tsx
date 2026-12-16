"use client";

import { useMemo, useRef, useState } from "react";
import { formatMoney } from "@/lib/currency";
import type { CurrencyCode, OrderType } from "@/lib/types";

const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const WD = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const PAY_LABEL: Record<string, string> = { cash: "💵 Efectivo", transfer: "🏦 Transferencia", card: "💳 Tarjeta", cod: "🛵 Al entregar" };
const TYPES: [OrderType, string][] = [["dine_in", "🍽️ En mesa"], ["pickup", "🥡 Para llevar"], ["delivery", "🛵 A domicilio"]];

interface OrderLite {
  createdAt: string;
  total: number;
  type: OrderType;
  paymentMethod: string;
  items: { name: string; qty: number }[];
}

export default function AnalyticsDashboard({
  orders,
  chatEvents,
  currency,
}: {
  orders: OrderLite[];
  chatEvents?: { createdAt: string }[];
  currency: CurrencyCode;
}) {
  const now = new Date();
  const money = (n: number) => formatMoney(n, currency);

  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selDay, setSelDay] = useState(now.getDate());
  const dayScrollRef = useRef<HTMLDivElement>(null);
  const scrollDays = (dir: -1 | 1) => {
    dayScrollRef.current?.scrollBy({ left: dir * 180, behavior: "smooth" });
  };

  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const data = useMemo(() => {
    const days = Array.from({ length: daysInMonth }, () => ({
      total: 0, count: 0,
      type: { dine_in: 0, pickup: 0, delivery: 0 } as Record<string, number>,
      products: new Map<string, number>(),
    }));
    let total = 0, count = 0;
    const typeTotals: Record<string, number> = { dine_in: 0, pickup: 0, delivery: 0 };
    const payTotals: Record<string, number> = {};
    const monthProducts = new Map<string, number>();
    for (const o of orders) {
      const d = new Date(o.createdAt);
      if (isNaN(d.getTime()) || d.getFullYear() !== year || d.getMonth() !== month) continue;
      const b = days[d.getDate() - 1];
      b.total += o.total; b.count++;
      b.type[o.type] = (b.type[o.type] ?? 0) + 1;
      for (const it of o.items) {
        b.products.set(it.name, (b.products.get(it.name) ?? 0) + it.qty);
        monthProducts.set(it.name, (monthProducts.get(it.name) ?? 0) + it.qty);
      }
      total += o.total; count++;
      typeTotals[o.type] = (typeTotals[o.type] ?? 0) + 1;
      payTotals[o.paymentMethod] = (payTotals[o.paymentMethod] ?? 0) + 1;
    }
    const chatCount = (chatEvents ?? []).filter((e) => {
      const d = new Date(e.createdAt);
      return !isNaN(d.getTime()) && d.getFullYear() === year && d.getMonth() === month;
    }).length;
    const avg = count ? Math.round(total / count) : 0;
    return { days, total, count, avg, chatCount, typeTotals, payTotals, monthProducts };
  }, [orders, chatEvents, year, month, daysInMonth]);

  const maxDay = Math.max(1, ...data.days.map((d) => d.total));
  const day = Math.min(selDay, daysInMonth);
  const b = data.days[day - 1];
  const topProducts = [...b.products.entries()].sort((a, c) => c[1] - a[1]).slice(0, 4);
  const dayLabel = `${WD[new Date(year, month, day).getDay()]} ${day} de ${MONTHS[month]}`;

  const payEntries = Object.entries(data.payTotals).sort((a, c) => c[1] - a[1]);
  const payMax = Math.max(1, ...payEntries.map(([, n]) => n));
  const topMonthProducts = [...data.monthProducts.entries()].sort((a, c) => c[1] - a[1]).slice(0, 8);

  // Last 12 months aggregated from all orders (real data)
  const monthlyData = useMemo(() => {
    const byMonth = new Map<string, { revenue: number; count: number }>();
    for (const o of orders) {
      const d = new Date(o.createdAt);
      if (isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const prev = byMonth.get(key) ?? { revenue: 0, count: 0 };
      byMonth.set(key, { revenue: prev.revenue + o.total, count: prev.count + 1 });
    }
    const result = [];
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("es-MX", { month: "short" });
      const agg = byMonth.get(key) ?? { revenue: 0, count: 0 };
      result.push({ label, revenue: agg.revenue, count: agg.count });
    }
    return result;
  }, [orders]);

  const shift = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };

  return (
    <div className="mt-5 space-y-4">
      {/* Month navigator */}
      <div className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm">
        <button onClick={() => shift(-1)} className="grid h-9 w-9 place-items-center rounded-full border border-neutral-200 text-lg hover:bg-neutral-50">◀</button>
        <div className="text-center">
          <p className="text-base font-bold">{MONTHS[month]} {year}</p>
          <p className="text-xs text-neutral-500">{money(data.total)} · {data.count} pedido{data.count === 1 ? "" : "s"}</p>
        </div>
        <button onClick={() => shift(1)} className="grid h-9 w-9 place-items-center rounded-full border border-neutral-200 text-lg hover:bg-neutral-50">▶</button>
      </div>

      {/* KPIs del mes seleccionado */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat icon="💰" label="Ingresos" value={money(data.total)} />
        <Stat icon="🎯" label="Ticket prom." value={money(data.avg)} />
        <Stat icon="🧾" label="Pedidos" value={String(data.count)} />
        <Stat icon="🤖" label="Consultas IA" value={String(data.chatCount)} />
      </div>

      {/* Daily bars + day picker */}
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold">Ventas por día</h2>
        {data.count === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-400">Sin pedidos en {MONTHS[month]} {year}.</p>
        ) : (
          <>
            {/* Bar chart — click a bar to select that day */}
            <div className="flex h-20 items-end gap-[3px]">
              {data.days.map((dd, i) => {
                const dn = i + 1;
                const on = dn === day;
                return (
                  <button key={dn} type="button" onClick={() => setSelDay(dn)} className="flex flex-1 flex-col items-end" title={`${dn}: ${money(dd.total)}`}>
                    <div className="w-full rounded-t transition-all" style={{ height: `${Math.max(3, (dd.total / maxDay) * 100)}%`, background: on ? "#E8552A" : "rgba(232,85,42,0.3)" }} />
                  </button>
                );
              })}
            </div>
            {/* Scrollable day chip selector */}
            <div className="relative mt-3 flex items-center gap-1">
              <button
                type="button"
                onClick={() => scrollDays(-1)}
                className="shrink-0 grid h-8 w-8 place-items-center rounded-full border border-neutral-200 bg-white text-neutral-500 hover:bg-neutral-50 shadow-sm"
              >‹</button>
              <div ref={dayScrollRef} className="flex flex-1 gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
              {data.days.map((dd, i) => {
                const dn = i + 1;
                const on = dn === day;
                const wd = WD[new Date(year, month, dn).getDay()];
                const hasOrders = dd.count > 0;
                return (
                  <button
                    key={dn}
                    type="button"
                    onClick={() => setSelDay(dn)}
                    className={`flex shrink-0 flex-col items-center rounded-xl px-3 py-2 text-center transition-colors ${
                      on
                        ? "bg-[#E8552A] text-white"
                        : hasOrders
                        ? "bg-orange-50 text-neutral-700 hover:bg-orange-100"
                        : "bg-neutral-50 text-neutral-400 hover:bg-neutral-100"
                    }`}
                  >
                    <span className={`text-[10px] font-medium uppercase ${on ? "text-orange-100" : "text-neutral-400"}`}>{wd}</span>
                    <span className="text-sm font-bold leading-none mt-0.5">{String(dn).padStart(2, "0")}</span>
                    {hasOrders && <span className={`mt-1 h-1 w-1 rounded-full ${on ? "bg-orange-200" : "bg-[#E8552A]"}`} />}
                  </button>
                );
              })}
              </div>
              <button
                type="button"
                onClick={() => scrollDays(1)}
                className="shrink-0 grid h-8 w-8 place-items-center rounded-full border border-neutral-200 bg-white text-neutral-500 hover:bg-neutral-50 shadow-sm"
              >›</button>
            </div>
          </>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Selected day detail */}
        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Detalle del día</h2>
          <p className="text-xs capitalize text-neutral-400">{dayLabel}</p>
          <p className="mt-2 text-3xl font-black">{money(b.total)}</p>
          <p className="text-xs text-neutral-500">{b.count} pedido{b.count === 1 ? "" : "s"}</p>

          <p className="mt-4 text-xs font-semibold text-neutral-400">MÁS PEDIDOS DEL DÍA</p>
          {topProducts.length === 0 ? (
            <p className="mt-1 text-sm text-neutral-400">Sin pedidos este día.</p>
          ) : (
            <ol className="mt-1 space-y-1 text-sm">
              {topProducts.map(([name, qty], i) => (
                <li key={name} className="flex justify-between">
                  <span className="truncate"><span className="text-neutral-400">{i + 1}.</span> {name}</span>
                  <span className="font-semibold">{qty}</span>
                </li>
              ))}
            </ol>
          )}

          <p className="mt-4 text-xs font-semibold text-neutral-400">TIPO DE PEDIDO DEL DÍA</p>
          <div className="mt-1 flex flex-wrap gap-2 text-sm">
            {TYPES.map(([k, label]) => (
              <span key={k} className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs">{label}: <b>{b.type[k] ?? 0}</b></span>
            ))}
          </div>
        </div>

        {/* Month summary: payments + types */}
        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Resumen de {MONTHS[month]}</h2>

          <p className="mt-3 text-xs font-semibold text-neutral-400">MÉTODOS DE PAGO</p>
          {payEntries.length === 0 ? (
            <p className="mt-1 text-sm text-neutral-400">Sin datos.</p>
          ) : (
            <ul className="mt-1 space-y-2">
              {payEntries.map(([k, n]) => (
                <li key={k}>
                  <div className="flex justify-between text-sm"><span>{PAY_LABEL[k] ?? k}</span><span className="font-semibold">{n} ({Math.round((n / data.count) * 100)}%)</span></div>
                  <div className="mt-1 h-2 rounded-full bg-neutral-100"><div className="h-2 rounded-full bg-[#E8552A]" style={{ width: `${(n / payMax) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-4 text-xs font-semibold text-neutral-400">TIPO DE PEDIDO</p>
          <ul className="mt-1 space-y-2">
            {TYPES.map(([k, label]) => {
              const n = data.typeTotals[k] ?? 0;
              const pct = data.count ? Math.round((n / data.count) * 100) : 0;
              return (
                <li key={k}>
                  <div className="flex justify-between text-sm"><span>{label}</span><span className="font-semibold">{n} ({pct}%)</span></div>
                  <div className="mt-1 h-2 rounded-full bg-neutral-100"><div className="h-2 rounded-full bg-[#1F6F54]" style={{ width: `${pct}%` }} /></div>
                </li>
              );
            })}
          </ul>

          <p className="mt-4 text-xs font-semibold text-neutral-400">PRODUCTOS MÁS VENDIDOS</p>
          {topMonthProducts.length === 0 ? (
            <p className="mt-1 text-sm text-neutral-400">Sin datos.</p>
          ) : (
            <ol className="mt-1 space-y-2">
              {topMonthProducts.map(([name, qty], i) => {
                const maxQty = topMonthProducts[0][1];
                const pct = Math.round((qty / maxQty) * 100);
                return (
                  <li key={name}>
                    <div className="flex justify-between text-sm">
                      <span className="truncate max-w-[70%]"><span className="text-neutral-400">{i + 1}.</span> {name}</span>
                      <span className="font-semibold">{qty} uds.</span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-neutral-100">
                      <div className="h-2 rounded-full bg-[#E8552A] transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>

      {/* Monthly charts — real data from all orders */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Ingresos mensuales */}
        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="mb-1 font-semibold">Ingresos mensuales</h2>
          <p className="mb-4 text-xs text-neutral-400">Últimos 12 meses</p>
          {monthlyData.every((m) => m.revenue === 0) ? (
            <p className="py-6 text-center text-sm text-neutral-400">Sin pedidos registrados aún.</p>
          ) : (
            <MonthlyBarChart
              data={monthlyData.map((m) => ({ label: m.label, value: m.revenue }))}
              format="currency"
              currency={currency}
            />
          )}
        </div>

        {/* Crecimiento (pedidos por mes) */}
        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="mb-1 font-semibold">Crecimiento de pedidos</h2>
          <p className="mb-4 text-xs text-neutral-400">Últimos 12 meses</p>
          {monthlyData.every((m) => m.count === 0) ? (
            <p className="py-6 text-center text-sm text-neutral-400">Sin pedidos registrados aún.</p>
          ) : (
            <MonthlyBarChart
              data={monthlyData.map((m) => ({ label: m.label, value: m.count }))}
              format="number"
            />
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <div className="text-xl">{icon}</div>
      <div className="mt-1 text-xl font-black">{value}</div>
      <div className="text-xs text-neutral-500">{label}</div>
    </div>
  );
}

function MonthlyBarChart({
  data,
  format,
  currency,
}: {
  data: { label: string; value: number }[];
  format: "number" | "currency";
  currency?: CurrencyCode;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex h-32 items-end gap-[3px]">
      {data.map((d, i) => {
        const pct = Math.max(2, (d.value / max) * 100);
        const isLatest = i === data.length - 1;
        const valLabel =
          format === "currency" && currency
            ? d.value >= 1000
              ? `$${(d.value / 1000).toFixed(1)}k`
              : `$${d.value}`
            : String(d.value);
        return (
          <div key={d.label} className="flex flex-1 flex-col items-center gap-1" title={valLabel}>
            <span className="text-[8px] font-semibold text-neutral-500">{d.value > 0 ? valLabel : ""}</span>
            <div className="flex w-full flex-1 items-end">
              <div
                className="w-full rounded-t transition-all"
                style={{
                  height: `${pct}%`,
                  background: isLatest ? "#E8552A" : d.value > 0 ? "rgba(232,85,42,0.4)" : "rgba(0,0,0,0.06)",
                }}
              />
            </div>
            <span className="text-[8px] text-neutral-400">{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}
