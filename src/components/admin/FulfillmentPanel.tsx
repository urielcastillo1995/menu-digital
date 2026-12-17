"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { formatMoney } from "@/lib/currency";
import { orderCode } from "@/lib/whatsapp";
import type { Order, OrderStatus, OrderType, PaymentMethod } from "@/lib/types";

const ACTIVE_STATUSES: OrderStatus[] = ["received", "preparing", "ready", "dispatched"];

const TYPE_LABEL: Record<OrderType, string> = {
  delivery: "🛵 Domicilio",
  pickup: "🥡 Para llevar",
  dine_in: "",
  walk_in: "🛒 Venta caja",
};

const PAY_LABEL: Record<PaymentMethod, string> = {
  card: "💳 Tarjeta",
  transfer: "🏦 Transferencia",
  cash: "💵 Efectivo",
  cod: "💵 Contra entrega",
};

const STATUS_META: Record<string, { label: string; color: string }> = {
  received: { label: "Recibido", color: "bg-blue-100 text-blue-700" },
  preparing: { label: "Preparando", color: "bg-amber-100 text-amber-700" },
  ready: { label: "Listo en cocina", color: "bg-emerald-100 text-emerald-700" },
  dispatched: { label: "En camino / Por recoger", color: "bg-purple-100 text-purple-700" },
};

export default function FulfillmentPanel({
  restaurantName,
  slug,
}: {
  restaurantName?: string;
  slug?: string;
}) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    tickRef.current = setInterval(() => setNow(new Date()), 30000);
    return () => { if (tickRef.current) clearInterval(tickRef.current); };
  }, []);

  function minsUntilPickup(pickupTime: string | undefined): number | null {
    if (!pickupTime) return null;
    const [h, m] = pickupTime.split(":").map(Number);
    if (isNaN(h) || isNaN(m)) return null;
    const target = new Date(now);
    target.setHours(h, m, 0, 0);
    return Math.round((target.getTime() - now.getTime()) / 60000);
  }

  const selected = orders.find((o) => o.id === selectedId) ?? null;

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/orders/list");
      const data = await res.json();
      const active: Order[] = (data.orders ?? []).filter(
        (o: Order) =>
          ["delivery", "pickup"].includes(o.type) &&
          ACTIVE_STATUSES.includes(o.status),
      );
      active.sort((a, b) => a.createdAt.localeCompare(b.createdAt)); // oldest first
      setOrders(active);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load]);

  async function move(o: Order, status: OrderStatus) {
    setBusy(o.id);
    try {
      await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: o.id, status }),
      });
      if (status === "delivered") {
        setOrders((cur) => cur.filter((x) => x.id !== o.id));
        if (selectedId === o.id) setSelectedId(null);
      } else {
        setOrders((cur) =>
          cur.map((x) => (x.id === o.id ? { ...x, status } : x)),
        );
      }
    } finally {
      setBusy(null);
    }
  }

  async function printOrderTicket(o: Order) {
    const origin = window.location.origin;
    const menuUrl = slug ? `${origin}/r/${slug}` : origin;
    const qr = await QRCode.toDataURL(menuUrl, { width: 240, margin: 1 });
    const html = buildOrderTicketHTML({ order: o, restaurantName, menuUrl, qr });
    const w = window.open("", "_blank", "width=380,height=680");
    if (!w) { alert("Permite las ventanas emergentes para imprimir el ticket."); return; }
    w.document.write(html);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 300);
  }

  if (!loading && orders.length === 0) {
    return (
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-1 text-sm font-bold text-neutral-700">Entregas y recogidas activas</h2>
        <p className="text-sm text-neutral-400">No hay pedidos de domicilio o para llevar en proceso ahora.</p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-[18rem_1fr]">
      {/* Order list */}
      <div className="rounded-2xl bg-white p-3 shadow-sm">
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-neutral-700">Entregas y recogidas</h2>
          <button onClick={load} className="text-xs text-neutral-400 hover:text-neutral-700" title="Actualizar">↻</button>
        </div>
        {loading && <p className="p-3 text-sm text-neutral-400">Cargando…</p>}
        <ul className="space-y-1">
          {orders.map((o) => {
            const meta = STATUS_META[o.status];
            const money = (n: number) => formatMoney(n, o.currency);
            return (
              <li key={o.id}>
                <button
                  onClick={() => setSelectedId(o.id)}
                  className={`flex w-full flex-col gap-0.5 rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                    selectedId === o.id ? "bg-[#E8552A] text-white" : "hover:bg-neutral-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">#{orderCode(o.id)}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${selectedId === o.id ? "bg-white/20 text-white" : meta?.color}`}>
                      {meta?.label}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs ${selectedId === o.id ? "text-white/80" : "text-neutral-500"}`}>
                      {TYPE_LABEL[o.type]}{o.customerName ? ` · ${o.customerName}` : ""}
                    </span>
                    <span className={`text-xs font-semibold ${selectedId === o.id ? "text-white" : "text-neutral-700"}`}>
                      {money(o.total)}
                    </span>
                  </div>
                  {o.etaNote && (
                    <span className={`text-[10px] ${selectedId === o.id ? "text-white/70" : "text-neutral-400"}`}>
                      {o.type === "delivery" ? `🛵 ${o.etaNote} min` : `✅ ${o.etaNote}`}
                    </span>
                  )}
                  {o.type === "pickup" && o.status === "received" && o.etaNote && (() => {
                    const mins = minsUntilPickup(o.etaNote);
                    if (mins === null) return null;
                    const urgent = mins <= 30;
                    const soon = mins <= 60;
                    return (
                      <span className={`text-[10px] font-semibold ${selectedId === o.id ? "text-white/90" : urgent ? "text-red-600" : soon ? "text-amber-600" : "text-neutral-400"}`}>
                        {urgent ? "🔴" : soon ? "⚡" : "🕒"} {mins > 0 ? `cocina en ${mins} min` : "enviar a cocina YA"}
                      </span>
                    );
                  })()}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Order detail */}
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        {!selected && (
          <p className="text-sm text-neutral-400">Elige un pedido para ver su detalle y gestionar el estado.</p>
        )}
        {selected && (() => {
          const o = selected;
          const money = (n: number) => formatMoney(n, o.currency);
          const meta = STATUS_META[o.status];

          // Caja gestiona la última milla: ready → dispatched → delivered.
          // Para pickup en "received", Caja también puede enviar a cocina manualmente.
          const pickupMins = o.type === "pickup" && o.status === "received" ? minsUntilPickup(o.etaNote) : null;
          const kitchenUrgent = pickupMins !== null && pickupMins >= 0 && pickupMins <= 30;
          const nextAction: { label: string; status: OrderStatus; color: string } | null =
            o.status === "received" && o.type === "pickup" ? {
              label: kitchenUrgent ? "🔴 Enviar a cocina YA" : "🍳 Enviar a cocina",
              status: "preparing",
              color: kitchenUrgent ? "bg-red-600" : "bg-amber-600",
            } :
            o.status === "ready" && o.type === "delivery" ? { label: "🛵 En camino", status: "dispatched", color: "bg-blue-600" } :
            o.status === "ready" && o.type === "pickup" ? { label: "✅ Listo para recoger", status: "dispatched", color: "bg-emerald-600" } :
            o.status === "dispatched" && o.type === "delivery" ? { label: "✓ Marcar como entregado", status: "delivered", color: "bg-[#E8552A]" } :
            o.status === "dispatched" && o.type === "pickup" ? { label: "✓ Marcar como recogido", status: "delivered", color: "bg-[#E8552A]" } :
            null;

          return (
            <>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-bold">#{orderCode(o.id)}</h2>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${meta?.color}`}>{meta?.label}</span>
                  </div>
                  <p className="text-sm text-neutral-500">{TYPE_LABEL[o.type]}</p>
                </div>
                <p className="text-2xl font-black text-[#E8552A]">{money(o.total)}</p>
              </div>

              {/* Customer */}
              <div className="mt-3 space-y-0.5 text-sm">
                {o.customerName && <p className="font-semibold">{o.customerName}</p>}
                {o.customerPhone && (
                  <p className="text-neutral-600">📞 <a href={`tel:${o.customerPhone}`} className="underline">{o.customerPhone}</a></p>
                )}
                {o.type === "delivery" && o.deliveryAddress && (
                  <p className="text-neutral-600">📍 {o.deliveryAddress}</p>
                )}
                {o.type === "delivery" && o.deliveryMapsUrl && (
                  <a href={o.deliveryMapsUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-xs font-semibold text-blue-600 underline">
                    Ver en Maps ↗
                  </a>
                )}
                {o.type === "pickup" && o.pickupTime && (
                  <p className="text-neutral-600">🕒 Recoge a las <b>{o.pickupTime}</b></p>
                )}
                {o.etaNote && (
                  <p className="font-semibold text-emerald-700">
                    {o.type === "delivery" ? `🛵 Llega en ${o.etaNote} min` : `✅ Listo a las ${o.etaNote}`}
                  </p>
                )}
                {o.type === "pickup" && o.status === "received" && pickupMins !== null && (
                  <div className={`mt-1 rounded-xl px-3 py-2 text-xs font-semibold ${pickupMins < 0 ? "bg-red-50 text-red-700" : kitchenUrgent ? "bg-red-50 text-red-700" : pickupMins <= 60 ? "bg-amber-50 text-amber-700" : "bg-blue-50 text-blue-700"}`}>
                    {pickupMins < 0
                      ? `⚠️ Recogida tardía — el cliente debió llegar hace ${Math.abs(pickupMins)} min.`
                      : kitchenUrgent
                      ? `🔴 ¡Faltan ${pickupMins} min para recoger! Envía a cocina ahora.`
                      : pickupMins <= 60
                      ? `⚡ Faltan ${pickupMins} min para recoger. Envía a cocina pronto.`
                      : `🕒 Faltan ${pickupMins} min para recoger. Envía a cocina cuando se aproxime la llegada del cliente.`}
                  </div>
                )}
                <p className="text-neutral-500">{PAY_LABEL[o.paymentMethod]} · {o.paymentStatus === "paid" ? "pagado" : "por cobrar"}</p>
              </div>

              {/* Items */}
              <ul className="mt-3 space-y-0.5 border-t pt-3 text-sm text-neutral-600">
                {o.items.map((it, i) => (
                  <li key={i} className="flex justify-between gap-2">
                    <span className="min-w-0">
                      {it.qty}× {it.name}
                      {it.modifiers && it.modifiers.length > 0 && (
                        <span className="ml-1 text-xs text-neutral-500">
                          ({it.modifiers.map((m) => m.optionName).join(", ")})
                        </span>
                      )}
                      {it.notes ? <em className="text-neutral-400"> · {it.notes}</em> : null}
                    </span>
                    <span className="shrink-0">{money(it.unitPrice * it.qty)}</span>
                  </li>
                ))}
                {o.loyaltyRedeemed && o.loyaltyRewardDescription && (
                  <li className="flex justify-between gap-2 font-semibold text-amber-700">
                    <span>🎁 {o.loyaltyRewardDescription} <em className="font-normal text-amber-600">(premio canjeado)</em></span>
                    <span className="shrink-0">{o.loyaltyDiscount ? `-${money(o.loyaltyDiscount)}` : "GRATIS"}</span>
                  </li>
                )}
              </ul>
              <div className="mt-2 space-y-0.5 border-t pt-2 text-sm">
                <div className="flex justify-between text-neutral-500"><span>Subtotal</span><span>{money(o.subtotal)}</span></div>
                {o.tip > 0 && <div className="flex justify-between text-neutral-500"><span>Propina</span><span>{money(o.tip)}</span></div>}
                {o.deliveryFee > 0 && <div className="flex justify-between text-neutral-500"><span>Envío</span><span>{money(o.deliveryFee)}</span></div>}
                <div className="flex justify-between font-bold"><span>Total</span><span>{money(o.total)}</span></div>
              </div>

              {/* Pending additions */}
              {o.pendingAdditions?.length ? (
                <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm">
                  <p className="font-semibold text-blue-800">➕ Adiciones pendientes de aceptar:</p>
                  {o.pendingAdditions.map((it, i) => (
                    <p key={i} className="text-blue-700">{it.qty}× {it.name}</p>
                  ))}
                </div>
              ) : null}

              {/* WhatsApp notification buttons */}
              {o.customerPhone && (() => {
                const phone = o.customerPhone.replace(/\D/g, "");
                const orderUrl = slug ? `${typeof window !== "undefined" ? window.location.origin : ""}/r/${slug}/order/${o.id}` : "";
                const waIcon = <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.088.537 4.05 1.475 5.763L.057 23.7a.75.75 0 0 0 .921.921l5.937-1.418A11.945 11.945 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.75a9.737 9.737 0 0 1-4.967-1.364l-.356-.211-3.683.88.893-3.573-.232-.368A9.712 9.712 0 0 1 2.25 12C2.25 6.615 6.615 2.25 12 2.25S21.75 6.615 21.75 12 17.385 21.75 12 21.75z"/></svg>;

                // Pickup ready: notify + auto-mark as dispatched
                if (o.type === "pickup" && o.status === "ready") {
                  const msg = encodeURIComponent(`¡Hola ${o.customerName ?? ""}! ✅ Tu pedido #${o.id.slice(-6).toUpperCase()} ya está listo para recoger. ¡Te esperamos! Puedes ver tu pedido aquí: ${orderUrl}`);
                  return (
                    <a href={`https://wa.me/${phone}?text=${msg}`} target="_blank" rel="noopener noreferrer"
                      onClick={() => move(o, "dispatched")}
                      className="mt-2 flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600">
                      {waIcon} Avisar que está listo
                    </a>
                  );
                }

                // Delivery ready: notify + auto-mark as dispatched (en camino)
                if (o.type === "delivery" && o.status === "ready") {
                  const msg = encodeURIComponent(`¡Hola ${o.customerName ?? ""}! 🛵 Tu pedido ya va en camino. Puedes seguir el estado aquí: ${orderUrl}`);
                  return (
                    <a href={`https://wa.me/${phone}?text=${msg}`} target="_blank" rel="noopener noreferrer"
                      onClick={() => move(o, "dispatched")}
                      className="mt-2 flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600">
                      {waIcon} Avisar que va en camino
                    </a>
                  );
                }

                // Delivery already dispatched: just resend WA if needed
                if (o.type === "delivery" && o.status === "dispatched") {
                  const msg = encodeURIComponent(`¡Hola ${o.customerName ?? ""}! 🛵 Tu pedido ya va en camino. Puedes seguir el estado aquí: ${orderUrl}`);
                  return (
                    <a href={`https://wa.me/${phone}?text=${msg}`} target="_blank" rel="noopener noreferrer"
                      className="mt-2 flex items-center gap-2 rounded-xl bg-neutral-200 px-4 py-2.5 text-sm font-semibold text-neutral-600 hover:bg-neutral-300">
                      {waIcon} Reenviar WhatsApp
                    </a>
                  );
                }

                return null;
              })()}

              {/* Actions */}
              <div className="mt-2 flex flex-wrap gap-2">
                {nextAction && (
                  <button
                    onClick={() => move(o, nextAction.status)}
                    disabled={busy === o.id}
                    className={`rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50 ${nextAction.color}`}
                  >
                    {busy === o.id ? "…" : nextAction.label}
                  </button>
                )}
                <button
                  onClick={() => printOrderTicket(o)}
                  className="rounded-xl border border-neutral-200 px-5 py-2.5 text-sm font-semibold text-neutral-600 hover:border-[#E8552A] hover:text-[#E8552A]"
                >
                  🖨 Imprimir ticket
                </button>
              </div>
            </>
          );
        })()}
      </div>
    </div>
  );
}

function esc(s: string): string {
  return s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c] as string));
}

function buildOrderTicketHTML({
  order: o,
  restaurantName,
  menuUrl,
  qr,
}: {
  order: Order;
  restaurantName?: string;
  menuUrl: string;
  qr: string;
}): string {
  const money = (n: number) => formatMoney(n, o.currency);
  const when = new Date(o.createdAt).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" });
  const typeLabel = o.type === "delivery" ? "🛵 Entrega a domicilio" : "🥡 Para llevar";
  const payLabel: Record<PaymentMethod, string> = {
    card: "Tarjeta", transfer: "Transferencia", cash: "Efectivo", cod: "Efectivo contra entrega",
  };

  const items = o.items.map((it) => `
    <div class="line"><span>${it.qty}× ${esc(it.name)}</span><span>${money(it.unitPrice * it.qty)}</span></div>
    ${it.notes ? `<div class="note">· ${esc(it.notes)}</div>` : ""}
  `).join("");

  return `<!doctype html><html><head><meta charset="utf-8"><title>Ticket #${orderCode(o.id)}</title>
  <style>
    @page { size: 80mm auto; margin: 0; }
    * { box-sizing: border-box; }
    body { width: 80mm; margin: 0; padding: 6mm 4mm; font-family: "Menlo","Courier New",monospace; color: #000; font-size: 12px; }
    .center { text-align: center; }
    .name { font-size: 15px; font-weight: 700; }
    .muted { color: #333; font-size: 11px; }
    hr { border: none; border-top: 1px dashed #000; margin: 6px 0; }
    .meta { font-size: 11px; }
    .line { display: flex; justify-content: space-between; gap: 8px; margin: 2px 0; }
    .note { font-size: 10px; color: #444; margin-left: 10px; }
    .total { display: flex; justify-content: space-between; font-size: 15px; font-weight: 800; margin-top: 4px; }
    .sub { font-size: 11px; color: #333; }
    .qr { display: block; margin: 6px auto 2px; width: 34mm; height: 34mm; }
    .foot { text-align: center; font-size: 10px; }
    .tag { font-weight: 700; }
  </style></head><body>
    <div class="center name">${esc(restaurantName ?? "")}</div>
    <hr>
    <div class="meta"><span class="tag">Pedido:</span> #${esc(orderCode(o.id))}</div>
    <div class="meta"><span class="tag">Tipo:</span> ${typeLabel}</div>
    <div class="meta muted">${esc(when)}</div>
    ${o.customerName ? `<div class="meta"><span class="tag">Cliente:</span> ${esc(o.customerName)}</div>` : ""}
    ${o.customerPhone ? `<div class="meta"><span class="tag">Tel:</span> ${esc(o.customerPhone)}</div>` : ""}
    ${o.deliveryAddress ? `<div class="meta"><span class="tag">Dirección:</span> ${esc(o.deliveryAddress)}</div>` : ""}
    ${o.type === "pickup" && o.pickupTime ? `<div class="meta"><span class="tag">Recoge:</span> ${esc(o.pickupTime)}</div>` : ""}
    ${o.etaNote ? `<div class="meta"><span class="tag">${o.type === "delivery" ? "Llega en:" : "Listo a las:"}</span> ${esc(o.etaNote)}${o.type === "delivery" ? " min" : ""}</div>` : ""}
    <hr>
    ${items}
    <hr>
    ${o.tip > 0 ? `<div class="line sub"><span>Propina</span><span>${money(o.tip)}</span></div>` : ""}
    ${o.deliveryFee > 0 ? `<div class="line sub"><span>Envío</span><span>${money(o.deliveryFee)}</span></div>` : ""}
    <div class="total"><span>TOTAL</span><span>${money(o.total)}</span></div>
    <div class="meta sub"><span class="tag">Pago:</span> ${esc(payLabel[o.paymentMethod])}${o.paymentStatus === "paid" ? " (pagado)" : " · por cobrar"}</div>
    <hr>
    <div class="foot">
      <div>Escanea y vuelve a pedir</div>
      <img class="qr" src="${qr}" alt="QR menú">
      <div>${esc(menuUrl)}</div>
      <div style="margin-top:4px">¡Gracias por tu preferencia!</div>
    </div>
  </body></html>`;
}
