"use client";

import { useEffect, useState } from "react";
import type { CurrencyCode, Order, OrderStatus } from "@/lib/types";
import { formatMoney } from "@/lib/currency";

const COLUMNS: { status: OrderStatus; label: string; color: string }[] = [
  { status: "received", label: "Recibido", color: "bg-blue-50 text-blue-700" },
  { status: "preparing", label: "En preparación", color: "bg-amber-50 text-amber-700" },
  { status: "ready", label: "Listo", color: "bg-emerald-50 text-emerald-700" },
  { status: "delivered", label: "Entregado", color: "bg-neutral-100 text-neutral-500" },
];

const NEXT: Record<OrderStatus, OrderStatus | null> = {
  pending_confirmation: null, received: "preparing", preparing: "ready", ready: "delivered",
  delivered: null, canceled: null,
};

const PREV: Record<OrderStatus, OrderStatus | null> = {
  pending_confirmation: null, received: null, preparing: "received", ready: "preparing",
  delivered: "ready", canceled: null,
};

const TYPE_ICON: Record<string, string> = { dine_in: "🍽️", pickup: "🥡", delivery: "🛵" };

export default function OrdersBoard({
  initialOrders, currency,
}: {
  initialOrders: Order[];
  currency: CurrencyCode;
}) {
  const [orders, setOrders] = useState<Order[]>(initialOrders);

  // Refresh periodically to pick up new incoming orders.
  useEffect(() => {
    const iv = setInterval(async () => {
      try {
        const res = await fetch("/api/admin/orders/list");
        if (res.ok) {
          const data = await res.json();
          if (data?.orders) setOrders(data.orders);
        }
      } catch {
        /* ignore */
      }
    }, 6000);
    return () => clearInterval(iv);
  }, []);

  async function move(o: Order, to: OrderStatus | null) {
    if (!to) return;
    setOrders((cur) => cur.map((x) => (x.id === o.id ? { ...x, status: to } : x)));
    await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: o.id, status: to }),
    });
  }

  async function remove(o: Order) {
    if (!confirm(`¿Eliminar este pedido? (#${o.id.replace("o_", "").slice(-5).toUpperCase()}) Esta acción no se puede deshacer.`)) return;
    setOrders((cur) => cur.filter((x) => x.id !== o.id));
    await fetch("/api/admin/orders", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: o.id }),
    });
  }

  return (
    <div className="grid gap-3 md:grid-cols-4">
      {COLUMNS.map((col) => {
        const items = orders.filter((o) => o.status === col.status);
        return (
          <div key={col.status} className="rounded-2xl bg-white p-3 shadow-sm">
            <div className="mb-2 flex items-center justify-between">
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${col.color}`}>{col.label}</span>
              <span className="text-xs text-neutral-400">{items.length}</span>
            </div>
            <div className="space-y-2">
              {items.map((o) => (
                <div key={o.id} className="rounded-xl border border-neutral-100 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">
                      {TYPE_ICON[o.type]} #{o.id.replace("o_", "").slice(-5).toUpperCase()}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-neutral-400">
                        {new Date(o.createdAt).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}
                      </span>
                      <button
                        onClick={() => remove(o)}
                        title="Eliminar pedido"
                        className="text-neutral-300 hover:text-red-500"
                      >
                        🗑
                      </button>
                    </div>
                  </div>
                  {o.tableLabel && <p className="text-xs text-[#E8552A]">{o.tableLabel}</p>}
                  {o.customerName && <p className="text-xs font-semibold text-neutral-700">{o.customerName}</p>}
                  {o.customerPhone && <p className="text-xs text-neutral-500">📞 <a href={`tel:${o.customerPhone}`} className="underline">{o.customerPhone}</a></p>}
                  {o.deliveryAddress && <p className="text-xs text-neutral-500">📍 {o.deliveryAddress}</p>}
                  {o.etaNote && (
                    <p className="mt-0.5 text-xs font-semibold text-emerald-700">
                      {o.type === "delivery" ? `🛵 Llega en ${o.etaNote} min` : `✅ Listo a las ${o.etaNote}`}
                    </p>
                  )}
                  <ul className="mt-1 text-xs text-neutral-600">
                    {o.items.map((i, idx) => (
                      <li key={idx}>{i.qty}× {i.name}{i.notes ? ` · ${i.notes}` : ""}</li>
                    ))}
                  </ul>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-sm font-bold">{formatMoney(o.total, currency)}</span>
                    <span className={`text-[10px] ${o.paymentStatus === "paid" ? "text-emerald-600" : "text-amber-600"}`}>
                      {o.paymentMethod} · {o.paymentStatus}
                    </span>
                  </div>
                  {(PREV[o.status] || NEXT[o.status]) && (
                    <div className="mt-2 flex gap-1.5">
                      {PREV[o.status] && (
                        <button
                          onClick={() => move(o, PREV[o.status])}
                          title={`Regresar a ${COLUMNS.find((c) => c.status === PREV[o.status])?.label}`}
                          className="rounded-lg border border-neutral-200 px-2 py-1.5 text-xs font-semibold text-neutral-500 hover:bg-neutral-50"
                        >
                          ←
                        </button>
                      )}
                      {NEXT[o.status] && (
                        <button
                          onClick={() => move(o, NEXT[o.status])}
                          className={`flex-1 rounded-lg py-1.5 text-xs font-semibold text-white ${
                            NEXT[o.status] === "ready" && o.type === "delivery" ? "bg-blue-600" :
                            NEXT[o.status] === "ready" && o.type === "pickup" ? "bg-emerald-600" :
                            "bg-[#E8552A]"
                          }`}
                        >
                          {NEXT[o.status] === "ready" && o.type === "delivery" ? "🛵 En camino" :
                           NEXT[o.status] === "ready" && o.type === "pickup" ? "✅ Listo para recoger" :
                           `→ ${COLUMNS.find((c) => c.status === NEXT[o.status])?.label}`}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {items.length === 0 && <p className="py-4 text-center text-xs text-neutral-300">—</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
