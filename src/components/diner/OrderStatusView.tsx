"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Order, OrderStatus } from "@/lib/types";
import { ui } from "@/lib/i18n";
import { formatMoney } from "@/lib/currency";
import { waLink, orderCode } from "@/lib/whatsapp";
import { useSettings } from "./useSettings";
import type { OrderType, PaymentMethod } from "@/lib/types";

const STEPS: OrderStatus[] = ["received", "preparing", "dispatched", "delivered"];
const TYPE_LABEL: Record<OrderType, string> = { dine_in: "🍽️ En mesa", pickup: "🥡 Para llevar", delivery: "🛵 A domicilio", walk_in: "🛒 Venta en caja" };
const PAY_LABEL: Record<PaymentMethod, string> = { card: "💳 Tarjeta", transfer: "🏦 Transferencia", cash: "💵 Efectivo", cod: "💵 Efectivo contra entrega" };

export default function OrderStatusView({
  slug, order: initial, primaryColor, restaurantWhatsapp, restaurantName,
}: {
  slug: string;
  order: Order;
  primaryColor: string;
  restaurantWhatsapp?: string;
  restaurantName?: string;
}) {
  const [order, setOrder] = useState(initial);
  const [origin, setOrigin] = useState("");
  const [mePid, setMePid] = useState<string | null>(null);
  const [lateNotified, setLateNotified] = useState(false);
  const lateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [stampInfo, setStampInfo] = useState<{ stamps: number; stampsRequired: number; rewardDescription: string } | null>(null);
  const [showStampModal, setShowStampModal] = useState(false);
  const prevStatusRef = useRef(initial.status);
  const { settings } = useSettings(slug, { locale: "es" });
  const T = ui(settings.locale);

  useEffect(() => {
    document.documentElement.style.setProperty("--brand", primaryColor);
    setOrigin(window.location.origin);
  }, [primaryColor]);

  // Once the table is seated, find this diner's own participant (the reservation
  // was created on their behalf) so "Unirme" resumes as that same person.
  useEffect(() => {
    if (order.type !== "dine_in" || !order.tableLabel) return;
    const mesaNum = order.tableLabel.match(/\d+/)?.[0] ?? order.tableLabel;
    (async () => {
      try {
        const res = await fetch(`/api/table/session?slug=${encodeURIComponent(slug)}&mesa=${encodeURIComponent(mesaNum)}`);
        const data = await res.json();
        const parts = data?.session?.participants ?? [];
        // The reservation participant is the one named like the order's customer (or the first).
        const mine = parts.find((p: { name?: string }) => p.name && order.customerName && p.name === order.customerName) ?? parts[0];
        if (mine?.id) setMePid(mine.id);
      } catch { /* ignore */ }
    })();
  }, [order.type, order.tableLabel, order.customerName, slug]);

  // Poll for status updates (staff changes status from the admin board).
  useEffect(() => {
    const iv = setInterval(async () => {
      try {
        const res = await fetch(`/api/orders/${order.id}`);
        const data = await res.json();
        if (data?.order) {
          const updated: typeof order = data.order;
          // Detect transition to "delivered" → check loyalty stamp
          if (prevStatusRef.current !== "delivered" && updated.status === "delivered" && updated.customerPhone) {
            try {
              const lr = await fetch(`/api/loyalty/check?slug=${encodeURIComponent(slug)}&phone=${encodeURIComponent(updated.customerPhone)}`);
              const ld = await lr.json();
              if (ld.config?.active && ld.customer) {
                setStampInfo({ stamps: ld.customer.stamps, stampsRequired: ld.config.stampsRequired, rewardDescription: ld.config.rewardDescription });
                setShowStampModal(true);
              }
            } catch { /* ignore */ }
          }
          prevStatusRef.current = updated.status;
          setOrder(updated);
        }
      } catch { /* ignore */ }
    }, 5000);
    return () => clearInterval(iv);
  }, [order.id, slug]);

  // When the reservation has an arrival time (pickupTime), schedule a notification
  // to caja after 10 minutes of tolerance have passed.
  useEffect(() => {
    if (order.type !== "dine_in" || order.status !== "pending_confirmation" || !order.pickupTime) return;
    const [h, m] = order.pickupTime.split(":").map(Number);
    if (isNaN(h) || isNaN(m)) return;

    const deadline = new Date();
    deadline.setHours(h, m, 0, 0);
    deadline.setMinutes(deadline.getMinutes() + 10);

    const msLeft = deadline.getTime() - Date.now();
    if (msLeft <= 0) {
      setLateNotified(true);
      return;
    }

    lateTimerRef.current = setTimeout(() => setLateNotified(true), msLeft);
    return () => { if (lateTimerRef.current) clearTimeout(lateTimerRef.current); };
  }, [order.type, order.status, order.pickupTime]);

  const stepLabel: Record<OrderStatus, string> = {
    pending_confirmation: "⏳ Pendiente de confirmación",
    received: T.statusReceived,
    preparing: T.statusPreparing,
    ready: T.statusPreparing, // "ready" = cocina terminó, aún no sale — sigue mostrando "En preparación"
    dispatched: order.type === "delivery" ? "🛵 En camino" : "✅ Listo para recoger",
    delivered: T.statusDelivered,
    canceled: "✕",
  };
  const pending = order.status === "pending_confirmation";
  const rejected = order.status === "canceled";
  // "ready" means kitchen done but not yet dispatched — treat it as step 2 (preparing) for the progress bar.
  const displayStatus = order.status === "ready" ? "preparing" : order.status;
  const currentIdx = STEPS.indexOf(displayStatus);
  const money = (n: number) => formatMoney(n, order.currency);

  // Caja rejected the order → show a clear rejection instead of "order received".
  if (rejected) {
    return (
      <div className="mx-auto min-h-screen max-w-md bg-[#faf8f5] p-4">
        <div className="rounded-3xl bg-white p-6 text-center shadow-sm">
          <div className="text-5xl">😔</div>
          <h1 className="mt-2 text-xl font-bold text-red-600">Pedido no confirmado</h1>
          <p className="mt-1 text-sm text-neutral-500">El restaurante no pudo tomar tu pedido en este momento.</p>
          <p className="mt-1 text-xs text-neutral-400">#{order.id.replace("o_", "").toUpperCase()}</p>
          {order.cancelReason && (
            <div className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
              <b>Motivo:</b> {order.cancelReason}
            </div>
          )}
          <p className="mt-4 text-xs text-neutral-500">Si crees que fue un error, comunícate con el restaurante{order.customerPhone ? "" : ""}. Puedes intentar otro pedido desde el menú.</p>
          <Link href={`/r/${slug}`} className="mt-5 inline-block rounded-full bg-brand px-6 py-2.5 text-sm font-semibold" style={{ color: "var(--brand-fg)" }}>
            Volver al menú
          </Link>
        </div>
        <div className="mt-4 rounded-3xl bg-white p-5 shadow-sm">
          <h2 className="mb-2 text-sm font-bold text-neutral-700">Tu pedido</h2>
          {order.items.map((it, i) => (
            <div key={i} className="flex justify-between py-1 text-sm">
              <span>{it.qty}× {it.name}</span><span>{money(it.unitPrice * it.qty)}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto min-h-screen max-w-md bg-[#faf8f5] p-4">
      <div className="rounded-3xl bg-white p-6 text-center shadow-sm">
        <div className="text-5xl">🎉</div>
        <h1 className="mt-2 text-xl font-bold">{T.orderReceived}</h1>
        <p className="text-sm text-neutral-500">{T.thanks}</p>
        <p className="mt-1 text-xs text-neutral-400">#{order.id.replace("o_", "").toUpperCase()}</p>
        {order.tableLabel && <p className="mt-1 text-sm">🍽️ {order.tableLabel}</p>}

        {pending && !(order.type === "dine_in" && order.tableLabel) && (
          <div className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
            ⏳ Tu pedido está <b>pendiente de confirmación</b>. El restaurante lo revisará{order.customerPhone ? " y puede llamarte" : ""} antes de prepararlo. Te avisaremos aquí cuando empiece.
          </div>
        )}

        {/* ETA box — shown once the restaurant confirms and sets an ETA */}
        {!pending && order.etaNote && order.type === "delivery" && (
          <div className="mt-4 rounded-2xl bg-blue-50 px-4 py-3 text-center">
            <p className="text-sm font-bold text-blue-800">🛵 Tiempo estimado de entrega</p>
            <p className="mt-0.5 text-2xl font-extrabold text-blue-700">{order.etaNote} min</p>
          </div>
        )}
        {!pending && order.etaNote && order.type === "pickup" && (
          <div className="mt-4 rounded-2xl bg-emerald-50 px-4 py-3 text-center">
            <p className="text-sm font-bold text-emerald-800">🥡 Hora aproximada de recogida</p>
            <p className="mt-0.5 text-2xl font-extrabold text-emerald-700">{order.etaNote}</p>
          </div>
        )}

        {/* "En camino" highlight when dispatched for delivery + confirm button */}
        {order.status === "dispatched" && order.type === "delivery" && (
          <div className="mt-4 rounded-2xl bg-blue-100 px-4 py-4 text-center">
            <p className="text-base font-bold text-blue-800">🛵 ¡Tu pedido va en camino!</p>
            <p className="mt-0.5 text-xs text-blue-700">El repartidor ya salió hacia tu dirección.</p>
            <ConfirmDeliveryButton orderId={order.id} onConfirmed={() => setOrder((o) => ({ ...o, status: "delivered" }))} />
          </div>
        )}
        {/* "Listo para recoger" highlight when dispatched for pickup */}
        {order.status === "dispatched" && order.type === "pickup" && (
          <div className="mt-4 rounded-2xl bg-emerald-100 px-4 py-3 text-center">
            <p className="text-base font-bold text-emerald-800">✅ ¡Tu pedido está listo!</p>
            <p className="mt-0.5 text-xs text-emerald-700">Pasa a recogerlo cuando gustes.</p>
          </div>
        )}

        {/* 10-minute tolerance notice for dine_in reservations without a table assigned yet */}
        {order.type === "dine_in" && pending && !order.tableLabel && order.pickupTime && (
          lateNotified ? (
            <div className="mt-3 rounded-2xl bg-red-50 px-4 py-3 text-center text-sm text-red-700 font-medium">
              ⏰ Se superaron los 10 minutos de tolerancia. El restaurante fue notificado y puede liberar la mesa.
            </div>
          ) : (
            <div className="mt-3 rounded-2xl bg-blue-50 px-4 py-3 text-center text-sm text-blue-700">
              ⏱️ Tienes <b>10 minutos de tolerancia</b> a partir de tu hora de llegada ({order.pickupTime}) para presentarte. Si te tardas más, el restaurante puede liberar la mesa.
            </div>
          )
        )}

        {/* "Comer aquí" reservation: once Caja assigns a table, show it + invite link */}
        {order.type === "dine_in" && order.tableLabel && (() => {
          const mesaNum = order.tableLabel.match(/\d+/)?.[0] ?? order.tableLabel;
          const joinUrl = `/r/${slug}?mesa=${encodeURIComponent(mesaNum)}`;
          const myUrl = mePid ? `${joinUrl}&me=${encodeURIComponent(mePid)}` : joinUrl; // resume as the reserver
          const inviteText = `¡Hola! 👋 Te comparto el link para que te unas a nuestra mesa (${order.tableLabel}${restaurantName ? " en " + restaurantName : ""}) y pidas con nosotros 🍽️:\n${origin}${joinUrl}`;
          const waInvite = `https://wa.me/?text=${encodeURIComponent(inviteText)}`;
          return (
            <div className={`mt-4 rounded-2xl px-4 py-4 text-left ${pending ? "bg-amber-50" : "bg-emerald-50"}`}>
              <p className={`text-center text-sm font-bold ${pending ? "text-amber-800" : "text-emerald-800"}`}>
                {pending ? `📌 ${order.tableLabel} reservada${order.pickupTime ? ` · llegas ~${order.pickupTime}` : ""}` : `🍽️ ¡Ya tienes ${order.tableLabel}!`}
              </p>
              <p className={`mt-1 text-center text-xs ${pending ? "text-amber-700" : "text-emerald-700"}`}>
                {pending
                  ? "Comparte el link para que tu acompañante se una y vayan pidiendo. El pedido va a cocina cuando lleguen y los sienten."
                  : "Tú y tus acompañantes pueden pedir juntos en esta mesa."}
              </p>

              {/* 10-minute tolerance notice */}
              {pending && order.pickupTime && (
                lateNotified ? (
                  <div className="mt-3 rounded-xl bg-red-50 px-3 py-2.5 text-center text-xs text-red-700 font-medium">
                    ⏰ Se superaron los 10 minutos de tolerancia. El restaurante fue notificado y puede liberar la mesa.
                  </div>
                ) : (
                  <div className="mt-3 rounded-xl bg-blue-50 px-3 py-2.5 text-center text-xs text-blue-700">
                    ⏱️ Tienes <b>10 minutos de tolerancia</b> a partir de tu hora de llegada ({order.pickupTime}) para presentarte. Si te tardas más, el restaurante puede liberar la mesa.
                  </div>
                )
              )}

              <a href={myUrl}
                className="mt-3 block rounded-2xl bg-emerald-600 py-3 text-center text-base font-bold text-white">
                {pending ? "Ver / editar mi pedido →" : "Unirme a mi mesa →"}
              </a>
              <a href={waInvite} target="_blank" rel="noopener noreferrer"
                className="mt-2 block rounded-2xl bg-[#25D366] py-2.5 text-center text-sm font-bold text-white">
                📲 Invitar a mi acompañante
              </a>
            </div>
          );
        })()}

        {/* WhatsApp: send the order details — hide once dispatched or delivered */}
        {!["dispatched", "delivered"].includes(order.status) && (() => {
          const isTransferPending = order.paymentMethod === "transfer" && order.paymentStatus !== "paid";
          const summary = [
            `🧾 Pedido #${orderCode(order.id)}`,
            `Tipo: ${TYPE_LABEL[order.type]}`,
            `Pago: ${PAY_LABEL[order.paymentMethod]}${order.paymentStatus === "paid" ? " (pagado)" : ""}`,
            order.deliveryAddress ? `Dirección: ${order.deliveryAddress}` : "",
            "",
            ...order.items.map((it) => `• ${it.qty}× ${it.name}${it.notes ? ` (${it.notes})` : ""} — ${money(it.unitPrice * it.qty)}`),
            "",
            `Total: ${money(order.total)}`,
          ].filter((l) => l !== null && l !== undefined).join("\n");
          const greeting = `Hola${restaurantName ? ", " + restaurantName : ""}.`;
          const text = isTransferPending
            ? `${greeting} Les comparto mi comprobante de transferencia 📎 (adjunto la imagen aquí) para confirmar mi pedido:\n\n${summary}`
            : `${greeting} Les comparto los datos de mi pedido:\n\n${summary}`;
          const link = waLink(restaurantWhatsapp, text);
          const label = isTransferPending ? "📲 Enviar comprobante de pago" : "📲 Enviar datos del pedido por WhatsApp";
          return (
            <div className="mt-4">
              {link ? (
                <a href={link} target="_blank" rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-4 py-3 text-base font-bold text-white">
                  {label}
                </a>
              ) : isTransferPending ? (
                <p className="rounded-2xl bg-neutral-100 px-4 py-3 text-center text-sm text-neutral-500">
                  Envía tu comprobante de transferencia al restaurante para confirmar tu pedido.
                </p>
              ) : null}
            </div>
          );
        })()}

        {/* Timeline */}
        <div className={`mt-6 ${pending ? "opacity-40" : ""}`}>
          <div className="flex justify-between">
            {STEPS.map((s, i) => (
              <div key={s} className="flex flex-1 flex-col items-center">
                <div
                  className={`grid h-9 w-9 place-items-center rounded-full text-sm font-bold ${
                    i <= currentIdx ? "bg-brand text-white" : "bg-neutral-200 text-neutral-400"
                  }`}
                  style={i <= currentIdx ? { backgroundColor: "var(--brand)" } : undefined}
                >
                  {i < currentIdx ? "✓" : i + 1}
                </div>
                <span className={`mt-1 text-[10px] ${i <= currentIdx ? "text-neutral-700" : "text-neutral-400"}`}>
                  {stepLabel[s]}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm font-semibold text-brand">{stepLabel[order.status]}</p>
        </div>
      </div>

      {/* Items */}
      <div className="mt-4 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-2 text-sm font-semibold text-neutral-500">{T.yourOrder}</h2>
        {order.items.map((i, idx) => (
          <div key={idx} className="flex justify-between py-1 text-sm">
            <span>{i.qty}× {i.name}{i.notes ? ` · ${i.notes}` : ""}</span>
            <span>{money(i.qty * i.unitPrice)}</span>
          </div>
        ))}
        {order.loyaltyRedeemed && order.loyaltyRewardDescription && (
          <div className="flex justify-between py-1 text-sm font-semibold text-amber-700">
            <span>🎁 {order.loyaltyRewardDescription} <span className="font-normal text-amber-600">(premio canjeado)</span></span>
            <span>{order.loyaltyDiscount ? `-${money(order.loyaltyDiscount)}` : "GRATIS"}</span>
          </div>
        )}
        <div className="mt-2 flex justify-between border-t pt-2 font-bold">
          <span>{T.total}</span><span>{money(order.total)}</span>
        </div>
        <p className="mt-1 text-xs text-neutral-400">
          {T.paymentMethod}: {order.paymentMethod} · {order.paymentStatus}
        </p>
      </div>

      <Link href={`/r/${slug}`} className="mt-4 block text-center text-sm text-brand">
        ← {T.backToMenu}
      </Link>

      {/* Stamp earned modal */}
      {showStampModal && stampInfo && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={() => setShowStampModal(false)}>
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="text-5xl">⭐</div>
            <h2 className="mt-3 text-xl font-black text-neutral-800">¡Conseguiste un sello!</h2>
            <p className="mt-1 text-sm text-neutral-500">
              Llevas <span className="font-bold text-neutral-800">{stampInfo.stamps} de {stampInfo.stampsRequired}</span> sellos para:
            </p>
            <div className="mt-3 rounded-2xl bg-amber-50 px-4 py-3">
              <p className="text-sm font-bold text-amber-800">🎁 {stampInfo.rewardDescription}</p>
            </div>
            {/* Mini stamp card */}
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {Array.from({ length: stampInfo.stampsRequired }).map((_, i) => (
                <div key={i} className={`flex h-10 w-10 items-center justify-center rounded-full text-lg ${i < stampInfo.stamps ? "bg-[#E8552A] text-white" : "border-2 border-neutral-200 text-neutral-300"}`}>
                  {i < stampInfo.stamps ? "⭐" : "☆"}
                </div>
              ))}
            </div>
            {stampInfo.stamps >= stampInfo.stampsRequired ? (
              <div className="mt-3 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                <p className="font-bold">🎉 ¡Ya tienes tu premio!</p>
                <p className="mt-1 text-xs leading-relaxed">Se aplicará automáticamente en tu próxima compra en línea al usar el mismo número de teléfono, o muéstra esta pantalla en el restaurante para canjearlo de inmediato.</p>
              </div>
            ) : (
              <div className="mt-3 rounded-2xl bg-blue-50 px-4 py-3 text-sm text-blue-800">
                <p className="text-xs leading-relaxed">📱 En tu próxima compra ingresa el <span className="font-bold">mismo número de teléfono</span> y tu sello se acumulará automáticamente.</p>
              </div>
            )}
            <button
              onClick={() => setShowStampModal(false)}
              className="mt-4 w-full rounded-2xl bg-[#E8552A] py-3 text-sm font-bold text-white"
            >
              ¡Genial!
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ConfirmDeliveryButton({ orderId, onConfirmed }: { orderId: string; onConfirmed: () => void }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function confirm() {
    setBusy(true);
    try {
      const res = await fetch(`/api/orders/${orderId}/confirm-delivery`, { method: "POST" });
      if (res.ok) { setDone(true); onConfirmed(); }
    } finally {
      setBusy(false);
    }
  }

  if (done) return <p className="mt-3 text-sm font-semibold text-blue-900">✓ ¡Gracias por confirmar!</p>;

  return (
    <button
      onClick={confirm}
      disabled={busy}
      className="mt-3 w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60"
    >
      {busy ? "…" : "✅ Confirmar que lo recibí"}
    </button>
  );
}
