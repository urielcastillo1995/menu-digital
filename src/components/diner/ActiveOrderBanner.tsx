"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Order } from "@/lib/types";

const KEY = (slug: string) => `salur:order:${slug}`;

// Shows the diner's in-progress order on the menu, so they still see the
// confirm/reject update even if they left the order screen.
export default function ActiveOrderBanner({ slug }: { slug: string }) {
  const [orderId, setOrderId] = useState<string | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try { setOrderId(localStorage.getItem(KEY(slug))); } catch { /* ignore */ }
  }, [slug]);

  useEffect(() => {
    if (!orderId) return;
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch(`/api/orders/${orderId}`);
        const data = await res.json();
        if (!alive) return;
        if (!data?.order) { clear(); return; }
        const o = data.order as Order;
        // Stop tracking finished orders so the banner doesn't linger.
        if (o.status === "delivered") { clear(); return; }
        setOrder(o);
      } catch { /* ignore */ }
    };
    load();
    const iv = setInterval(load, 6000);
    return () => { alive = false; clearInterval(iv); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  function clear() {
    try { localStorage.removeItem(KEY(slug)); } catch { /* ignore */ }
    setOrderId(null); setOrder(null);
  }

  if (!orderId || !order || dismissed) return null;

  const code = order.id.replace(/^o_/, "").toUpperCase();
  const href = `/r/${slug}/order/${order.id}`;

  let bg = "bg-amber-50", text = "text-amber-800", msg = "";
  const eta = order.etaNote;
  if (order.status === "canceled") {
    bg = "bg-red-50"; text = "text-red-700";
    msg = `❌ Tu pedido #${code} fue rechazado${order.cancelReason ? ` · ${order.cancelReason}` : ""}`;
  } else if (order.status === "pending_confirmation") {
    bg = "bg-amber-50"; text = "text-amber-800";
    msg = `⏳ Tu pedido #${code} está pendiente de confirmación`;
  } else if (order.type === "dine_in" && order.tableLabel) {
    bg = "bg-emerald-50"; text = "text-emerald-800";
    msg = `🍽️ ¡Te asignaron ${order.tableLabel}!`;
  } else if (order.status === "dispatched" && order.type === "delivery") {
    bg = "bg-blue-50"; text = "text-blue-800";
    msg = `🛵 ¡Tu pedido #${code} va en camino!${eta ? ` · Llega en ${eta} min` : ""}`;
  } else if (order.status === "dispatched" && order.type === "pickup") {
    bg = "bg-emerald-50"; text = "text-emerald-800";
    msg = `✅ ¡Tu pedido #${code} está listo para recoger!${eta ? ` · Desde las ${eta}` : ""}`;
  } else if (order.status === "ready" || order.status === "preparing") {
    bg = "bg-emerald-50"; text = "text-emerald-800";
    msg = `👨‍🍳 Preparando tu pedido #${code}${eta && order.type === "delivery" ? ` · Llega en ~${eta} min` : eta && order.type === "pickup" ? ` · Listo a las ${eta}` : ""}`;
  } else {
    bg = "bg-emerald-50"; text = "text-emerald-800";
    msg = `✅ Tu pedido #${code} fue confirmado${eta && order.type === "delivery" ? ` · Llega en ~${eta} min` : eta && order.type === "pickup" ? ` · Listo a las ${eta}` : ""}`;
  }

  return (
    <div className="px-3 pt-3">
      <div className={`flex items-center justify-between gap-2 rounded-2xl ${bg} px-4 py-2.5`}>
        <Link href={href} className={`flex-1 text-sm font-semibold ${text}`}>
          {msg} <span className="underline">· Ver estado →</span>
        </Link>
        <button
          onClick={() => {
            // For finished/canceled orders, clear fully. For active ones, just hide the banner
            // so the reservation session is preserved on refresh.
            if (order.status === "delivered" || order.status === "canceled") clear();
            else setDismissed(true);
          }}
          className={`shrink-0 text-xs ${text} opacity-60`} aria-label="Ocultar">✕</button>
      </div>
    </div>
  );
}
