"use client";

import { useState } from "react";
import { formatMoney } from "@/lib/currency";
import type { Order, OrderType, PaymentMethod } from "@/lib/types";

const TYPE_LABEL: Record<OrderType, string> = { dine_in: "🍴 Mesa", pickup: "🥡 Para llevar", delivery: "🛵 Domicilio", walk_in: "🛒 Venta caja" };
const PAY_LABEL: Record<PaymentMethod, string> = { card: "💳 Tarjeta", transfer: "🏦 Transferencia", cash: "💵 Efectivo", cod: "💵 Efectivo c/entrega" };

function code(id: string) { return id.replace(/^o_/, "").toUpperCase(); }
function isToday(iso: string) {
  const d = new Date(iso); const n = new Date();
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
}

export default function DaySales() {
  const [open, setOpen] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  async function load() {
    setOpen(true);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/orders/list");
      const data = await res.json();
      const today: Order[] = (data.orders ?? [])
        .filter((o: Order) => isToday(o.createdAt) && o.status !== "canceled")
        .sort((a: Order, b: Order) => b.createdAt.localeCompare(a.createdAt));
      setOrders(today);
    } finally {
      setLoading(false);
    }
  }

  const total = orders.reduce((s, o) => s + o.total, 0);
  const currency = orders[0]?.currency ?? "MXN";
  const money = (n: number, c = currency) => formatMoney(n, c);
  const typeText = (o: Order) => o.type === "dine_in" ? (o.tableLabel || "🍴 Comer aquí") : TYPE_LABEL[o.type];

  return (
    <>
      <button onClick={load}
        className="rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-semibold text-neutral-600 hover:border-[#E8552A] hover:text-[#E8552A]">
        📋 Ventas de hoy
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={() => setOpen(false)}>
          <div className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-3xl bg-white sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b px-4 py-3">
              <div>
                <h2 className="text-base font-bold">Ventas de hoy</h2>
                <p className="text-xs text-neutral-500">{orders.length} pedido{orders.length === 1 ? "" : "s"} · {money(total)}</p>
              </div>
              <button onClick={() => setOpen(false)} className="text-neutral-400">✕</button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {loading && <p className="p-4 text-center text-sm text-neutral-400">Cargando…</p>}
              {!loading && orders.length === 0 && <p className="p-4 text-center text-sm text-neutral-400">Aún no hay ventas hoy.</p>}
              <div className="space-y-2">
                {orders.map((o) => {
                  const paid = o.paymentStatus === "paid";
                  const when = new Date(o.createdAt).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
                  const isOpen = expanded === o.id;
                  return (
                    <div key={o.id} className="rounded-xl border border-neutral-100">
                      <button onClick={() => setExpanded(isOpen ? null : o.id)} className="flex w-full items-center justify-between gap-2 p-3 text-left">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-neutral-900 px-1.5 py-0.5 text-[10px] font-bold text-white">#{code(o.id)}</span>
                            <span className="text-sm font-semibold">{typeText(o)}</span>
                          </div>
                          <p className="truncate text-xs text-neutral-400">
                            {o.customerName ? o.customerName + " · " : ""}{when} · {PAY_LABEL[o.paymentMethod]}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-sm font-bold">{money(o.total, o.currency)}</p>
                          <span className={`text-[11px] font-semibold ${paid ? "text-emerald-600" : "text-amber-600"}`}>{paid ? "✓ Pagado" : "Por cobrar"}</span>
                        </div>
                      </button>
                      {isOpen && (
                        <div className="border-t px-3 py-2 text-sm">
                          {o.type === "delivery" && o.deliveryAddress && <p className="mb-1 text-xs text-neutral-500">📍 {o.deliveryAddress}</p>}
                          {o.type === "pickup" && o.pickupTime && <p className="mb-1 text-xs text-neutral-500">🕒 Recoge {o.pickupTime}</p>}
                          {o.customerPhone && <p className="mb-1 text-xs text-neutral-500">📞 {o.customerPhone}</p>}
                          <ul className="space-y-0.5 text-neutral-600">
                            {o.items.map((it, i) => (
                              <li key={i} className="flex justify-between gap-2">
                                <span>{it.qty}× {it.name}{it.notes ? <em className="text-neutral-400"> · {it.notes}</em> : null}</span>
                                <span className="shrink-0">{money(it.unitPrice * it.qty, o.currency)}</span>
                              </li>
                            ))}
                          </ul>
                          <div className="mt-1 flex justify-between border-t pt-1 font-semibold">
                            <span>Total</span><span>{money(o.total, o.currency)}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
