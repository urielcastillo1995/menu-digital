"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatMoney } from "@/lib/currency";
import { waLink, orderCode } from "@/lib/whatsapp";
import type { Order, PaymentMethod, OrderType } from "@/lib/types";

const TYPE_LABEL: Record<OrderType, string> = { dine_in: "🍴 Comer aquí", pickup: "🥡 Para llevar", delivery: "🛵 A domicilio", walk_in: "🛒 Venta caja" };
const PAY_LABEL: Record<PaymentMethod, string> = { card: "💳 Tarjeta", transfer: "🏦 Transferencia", cash: "💵 Efectivo", cod: "💵 Efectivo contra entrega" };

interface TableInfo { id: string; label: string; mesa: string; occupied: boolean; room: string }

export default function PendingOrders({ restaurantName }: { restaurantName?: string }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [additionOrders, setAdditionOrders] = useState<Order[]>([]); // confirmed orders with pendingAdditions
  const [busy, setBusy] = useState<string | null>(null);
  const [picker, setPicker] = useState<Order | null>(null);
  const [tables, setTables] = useState<TableInfo[]>([]);
  const [selected, setSelected] = useState<TableInfo | null>(null);
  const [etaPicker, setEtaPicker] = useState<Order | null>(null);
  const [etaInput, setEtaInput] = useState("");
  const [addEtaPicker, setAddEtaPicker] = useState<Order | null>(null); // accept-additions modal
  const [addEtaInput, setAddEtaInput] = useState("");
  const prevCount = useRef(0);
  const prevAddCount = useRef(0);
  const audioRef = useRef<AudioContext | null>(null);

  const beep = useCallback(() => {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ac = audioRef.current ?? new Ctx();
      audioRef.current = ac;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.connect(g); g.connect(ac.destination);
      o.frequency.value = 880; g.gain.value = 0.08;
      o.start(); o.stop(ac.currentTime + 0.25);
    } catch { /* ignore */ }
  }, []);

  const load = useCallback(async () => {
    try {
      const [ordRes, sesRes] = await Promise.all([
        fetch("/api/admin/orders/list"),
        fetch("/api/admin/table-sessions"),
      ]);
      const data = await ordRes.json();
      const ses = await sesRes.json();
      // A reserved order is already handled (its table is held), so hide it.
      const reserved = new Set<string>(
        (ses.sessions ?? []).filter((s: { status: string; orderId: string | null }) => s.status === "reserved" && s.orderId).map((s: { orderId: string }) => s.orderId)
      );
      const pend: Order[] = (data.orders ?? []).filter((o: Order) => o.status === "pending_confirmation" && !reserved.has(o.id));
      const withAdditions: Order[] = (data.orders ?? []).filter((o: Order) =>
        ["received", "preparing"].includes(o.status) && o.pendingAdditions?.length
      );
      setOrders(pend);
      setAdditionOrders(withAdditions);
      if (pend.length > prevCount.current || withAdditions.length > prevAddCount.current) beep();
      prevCount.current = pend.length;
      prevAddCount.current = withAdditions.length;
    } catch { /* ignore */ }
  }, [beep]);

  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load]);

  async function act(o: Order, status: "received" | "canceled", etaNote?: string) {
    let reason: string | undefined;
    if (status === "canceled") {
      const r = prompt(`¿Rechazar el pedido de ${o.customerName || "cliente"}?\nEscribe el motivo (lo verá el cliente):`, "");
      if (r === null) return;
      reason = r.trim() || undefined;
    }
    // For delivery/pickup: ask for ETA before confirming (only on the first call, before the picker is shown).
    if (status === "received" && (o.type === "delivery" || o.type === "pickup") && etaNote === undefined) {
      // Pre-fill with customer's requested pickup time
      setEtaInput(o.type === "delivery" ? "30" : (o.pickupTime ?? ""));
      setEtaPicker(o);
      return;
    }
    setBusy(o.id);
    try {
      await fetch("/api/admin/orders", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: o.id, status, reason, etaNote: etaNote || undefined }),
      });
      setOrders((cur) => cur.filter((x) => x.id !== o.id));
      prevCount.current = Math.max(0, prevCount.current - 1);
    } finally {
      setBusy(null);
      setEtaPicker(null);
      setEtaInput("");
    }
  }

  async function openPicker(o: Order) {
    setSelected(null);
    setPicker(o);
    try {
      const res = await fetch("/api/admin/table-sessions");
      const data = await res.json();
      setTables(data.tables ?? []);
    } catch { setTables([]); }
  }

  async function assignTable(mode: "seat" | "reserve") {
    if (!picker || !selected || busy) return;
    const orderId = picker.id;
    const mesaLabel = selected.label;
    setBusy(orderId);
    try {
      const res = await fetch("/api/admin/open-table", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, mesaLabel, mode }),
      });
      if (res.ok) {
        setPicker(null);
        setSelected(null);
        await load(); // refresh the queue (reserved/seated orders drop out)
      }
    } finally {
      setBusy(null);
    }
  }

  async function acceptAdditions(o: Order, etaNote?: string) {
    if (etaNote === undefined) {
      // Show ETA modal — always open so caja can optionally update ETA.
      setAddEtaInput(o.etaNote ?? (o.type === "delivery" ? "30" : ""));
      setAddEtaPicker(o);
      return;
    }
    setBusy(o.id);
    try {
      await fetch("/api/admin/orders", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: o.id, action: "accept_additions", etaNote: etaNote || undefined }),
      });
      setAdditionOrders((cur) => cur.filter((x) => x.id !== o.id));
      prevAddCount.current = Math.max(0, prevAddCount.current - 1);
    } finally {
      setBusy(null);
      setAddEtaPicker(null);
      setAddEtaInput("");
    }
  }

  if (orders.length === 0 && additionOrders.length === 0) return null;

  return (
    <div className="space-y-4">

    {/* ── Additions waiting for caja approval ───────────────────────── */}
    {additionOrders.length > 0 && (
      <div className="rounded-2xl border-2 border-blue-300 bg-blue-50 p-4">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-blue-800">
          ➕ Productos por agregar
          <span className="rounded-full bg-blue-500 px-2 py-0.5 text-xs font-bold text-white">{additionOrders.length}</span>
        </h2>
        <div className="space-y-3">
          {additionOrders.map((o) => {
            const money = (n: number) => formatMoney(n, o.currency);
            return (
              <div key={o.id} className="rounded-xl bg-white p-3 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-neutral-900 px-2 py-0.5 text-xs font-bold text-white">#{orderCode(o.id)}</span>
                    <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-semibold">{TYPE_LABEL[o.type]}</span>
                  </div>
                  {o.etaNote && (
                    <span className="text-xs text-blue-700 font-semibold">
                      {o.type === "delivery" ? `🛵 ${o.etaNote} min` : `✅ ${o.etaNote}`}
                    </span>
                  )}
                </div>
                {o.customerName && <p className="mt-1 text-sm font-semibold">{o.customerName}</p>}
                <p className="mt-1 text-xs font-semibold text-blue-700">Productos a agregar:</p>
                <ul className="mt-1 space-y-0.5 text-sm text-neutral-600">
                  {(o.pendingAdditions ?? []).map((it, i) => (
                    <li key={i} className="flex justify-between gap-2">
                      <span>➕ {it.qty}× {it.name}{it.modifiers && it.modifiers.length > 0 ? <span className="ml-1 text-xs text-neutral-500">({it.modifiers.map((m: {optionName: string}) => m.optionName).join(", ")})</span> : null}{it.notes ? <em className="text-neutral-400"> · {it.notes}</em> : null}</span>
                      <span className="shrink-0">{money(it.unitPrice * it.qty)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex gap-2">
                  <button onClick={() => acceptAdditions(o)} disabled={busy === o.id}
                    className="flex-1 rounded-xl bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
                    {busy === o.id ? "…" : "✓ Aceptar y enviar a cocina"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    )}

    {/* ── New orders pending confirmation ───────────────────────────── */}
    {orders.length > 0 && (
    <div className="mb-4 rounded-2xl border-2 border-amber-300 bg-amber-50 p-4">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-amber-800">
        🔔 Pedidos por confirmar
        <span className="rounded-full bg-amber-500 px-2 py-0.5 text-xs font-bold text-white">{orders.length}</span>
      </h2>
      <div className="space-y-3">
        {orders.map((o) => {
          const money = (n: number) => formatMoney(n, o.currency);
          const when = new Date(o.createdAt).toLocaleString("es-MX", { timeStyle: "short" });
          return (
            <div key={o.id} className="rounded-xl bg-white p-3 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-neutral-900 px-2 py-0.5 text-xs font-bold text-white">#{orderCode(o.id)}</span>
                  <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-semibold">{TYPE_LABEL[o.type]}</span>
                  <span className="text-xs text-neutral-400">{when}</span>
                </div>
                <span className="text-sm font-black text-[#E8552A]">{money(o.total)}</span>
              </div>

              {/* Customer + fulfillment */}
              <div className="mt-2 space-y-0.5 text-sm">
                {o.customerName && <p className="font-semibold">{o.customerName}</p>}
                {o.customerPhone && (
                  <p className="text-neutral-600">📞 <a href={`tel:${o.customerPhone}`} className="underline">{o.customerPhone}</a></p>
                )}
                {o.type === "pickup" && o.pickupTime && <p className="text-neutral-600">🕒 Recoge a las <b>{o.pickupTime}</b></p>}
                {o.type === "dine_in" && <p className="text-neutral-600">🕒 Llega a las <b>{o.pickupTime || "—"}</b> · 👥 <b>{o.partySize ?? 1}</b> {(o.partySize ?? 1) === 1 ? "persona" : "personas"}</p>}
                {o.type === "delivery" && o.deliveryAddress && <p className="text-neutral-600">📍 {o.deliveryAddress}</p>}
                {o.type === "delivery" && o.deliveryMapsUrl && (
                  <a href={o.deliveryMapsUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-xs font-semibold text-blue-600 underline">
                    Ver ubicación en Maps ↗
                  </a>
                )}
                <p className="text-neutral-500">{PAY_LABEL[o.paymentMethod]}{o.paymentStatus === "paid" ? " · pagado" : " · por cobrar"}</p>
              </div>

              {/* Items */}
              <ul className="mt-2 space-y-0.5 border-t pt-2 text-sm text-neutral-600">
                {o.items.map((it, i) => (
                  <li key={i} className="flex justify-between gap-2">
                    <span className="min-w-0">
                      {it.qty}× {it.name}
                      {it.modifiers && it.modifiers.length > 0 && (
                        <span className="ml-1 text-xs text-neutral-500">
                          ({it.modifiers.map((m: {optionName: string}) => m.optionName).join(", ")})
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

              {/* Transfer awaiting proof: ask the customer for the receipt on WhatsApp */}
              {o.paymentMethod === "transfer" && o.paymentStatus !== "paid" && o.customerPhone && (() => {
                const link = waLink(o.customerPhone, `Hola${o.customerName ? " " + o.customerName : ""}, recibimos tu pedido #${orderCode(o.id)}${restaurantName ? " en " + restaurantName : ""}. Para confirmarlo, ¿nos compartes tu comprobante de transferencia por aquí? ¡Gracias! 🙌`);
                return link ? (
                  <a href={link} target="_blank" rel="noopener noreferrer"
                    className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-3 py-2 text-sm font-semibold text-white">
                    📲 Pedir comprobante por WhatsApp
                  </a>
                ) : null;
              })()}

              <div className="mt-3 flex gap-2">
                {o.type === "dine_in" ? (
                  <button onClick={() => openPicker(o)} disabled={busy === o.id}
                    className="flex-1 rounded-xl bg-emerald-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
                    {busy === o.id ? "…" : "🍽️ Asignar mesa"}
                  </button>
                ) : (
                  <button onClick={() => act(o, "received")} disabled={busy === o.id}
                    className="flex-1 rounded-xl bg-emerald-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
                    {busy === o.id ? "…" : o.type === "pickup" ? "✓ Confirmar pedido" : "✓ Confirmar y enviar a cocina"}
                  </button>
                )}
                <button onClick={() => act(o, "canceled")} disabled={busy === o.id}
                  className="rounded-xl border border-neutral-200 px-3 py-2 text-sm font-semibold text-neutral-500 hover:border-red-300 hover:text-red-600 disabled:opacity-50">
                  Rechazar
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* ETA picker for delivery / pickup confirmation */}
      {etaPicker && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={() => setEtaPicker(null)}>
          <div className="w-full max-w-md rounded-t-3xl bg-white p-5 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-1 flex items-center justify-between">
              <h3 className="text-base font-bold">
                {etaPicker.type === "delivery" ? "🛵 Tiempo estimado de entrega" : "✅ Hora de recogida aproximada"}
              </h3>
              <button onClick={() => setEtaPicker(null)} className="text-neutral-400">✕</button>
            </div>
            <p className="mb-3 text-xs text-neutral-500">
              {etaPicker.type === "delivery"
                ? "El cliente verá esto en su pantalla de seguimiento."
                : "El cliente verá cuándo puede pasar a recoger."}
            </p>
            {etaPicker.type === "pickup" && (
              <div className="mb-3 rounded-xl bg-blue-50 px-3 py-2 text-xs text-blue-700">
                📌 El pedido quedará <strong>confirmado</strong> pero <strong>no irá a cocina</strong> todavía. Envíalo a cocina desde "Entregas y recogidas" cuando se aproxime la llegada del cliente.
              </div>
            )}
            {etaPicker.type === "delivery" ? (
              <div>
                <p className="mb-2 text-xs font-semibold text-neutral-500">MINUTOS APROXIMADOS</p>
                <div className="mb-3 flex gap-2">
                  {["15", "20", "30", "45", "60"].map((v) => (
                    <button key={v} type="button" onClick={() => setEtaInput(v)}
                      className={`flex-1 rounded-xl border py-2 text-sm font-semibold ${etaInput === v ? "border-[#E8552A] bg-[#E8552A]/10 text-[#E8552A]" : "border-neutral-200 text-neutral-600"}`}>
                      {v}
                    </button>
                  ))}
                </div>
                <input value={etaInput} onChange={(e) => setEtaInput(e.target.value)} placeholder="Otro (ej. 25)" className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm" />
              </div>
            ) : (
              <div>
                <p className="mb-2 text-xs font-semibold text-neutral-500">HORA DE RECOGIDA</p>
                <input type="time" value={etaInput} onChange={(e) => setEtaInput(e.target.value)} className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm" />
              </div>
            )}
            <div className="mt-4 flex gap-2">
              <button type="button" disabled={busy === etaPicker.id}
                onClick={() => act(etaPicker, "received", "")}
                className="flex-1 rounded-xl border border-neutral-200 py-2.5 text-sm font-semibold text-neutral-500 disabled:opacity-50">
                {busy === etaPicker.id ? "…" : "Confirmar sin tiempo"}
              </button>
              <button type="button" disabled={busy === etaPicker.id || !etaInput.trim()}
                onClick={() => act(etaPicker, "received", etaInput.trim())}
                className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white disabled:opacity-50">
                {busy === etaPicker.id ? "…" : "✓ Confirmar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Table picker for a "comer aquí" reservation */}
      {picker && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={() => setPicker(null)}>
          <div className="w-full max-w-md rounded-t-3xl bg-white p-4 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-1 flex items-center justify-between">
              <h3 className="text-base font-bold">Elige una mesa</h3>
              <button onClick={() => setPicker(null)} className="text-neutral-400">✕</button>
            </div>
            <p className="mb-3 text-xs text-neutral-500">
              {picker.customerName || "Reserva"} · 👥 {picker.partySize ?? 1} · 🕒 llega {picker.pickupTime || "—"}
            </p>
            {tables.length === 0 ? (
              <p className="py-4 text-center text-sm text-neutral-400">No hay mesas configuradas. Agrégalas en "QR mesas".</p>
            ) : (
              <div className="max-h-72 overflow-y-auto space-y-3">
                {[...new Set(tables.map((t) => t.room))].map((room) => (
                  <div key={room}>
                    {[...new Set(tables.map((t) => t.room))].length > 1 && (
                      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">{room}</p>
                    )}
                    <div className="grid grid-cols-3 gap-2">
                      {tables.filter((t) => t.room === room).map((t) => (
                        <button key={t.id} type="button" disabled={t.occupied}
                          onClick={() => setSelected(t)}
                          className={`rounded-xl border px-2 py-3 text-sm font-semibold ${
                            t.occupied ? "cursor-not-allowed border-neutral-100 bg-neutral-100 text-neutral-300"
                            : selected?.id === t.id ? "border-[#E8552A] bg-[#E8552A]/10 text-[#E8552A]"
                            : "border-neutral-200 text-neutral-700 hover:border-[#E8552A]"
                          }`}>
                          {t.label}
                          {t.occupied && <span className="block text-[10px] font-normal">ocupada</span>}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-4 flex gap-2">
              <button onClick={() => assignTable("seat")} disabled={!selected || busy === picker.id}
                className="flex-1 rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-40">
                🍽️ Sentar ahora
              </button>
              <button onClick={() => assignTable("reserve")} disabled={!selected || busy === picker.id}
                className="flex-1 rounded-xl border border-neutral-300 px-3 py-2.5 text-sm font-semibold text-neutral-600 disabled:opacity-40">
                📌 Apartar para su hora
              </button>
            </div>
            <p className="mt-2 text-center text-[11px] text-neutral-400">"Sentar ahora" manda el pedido a cocina. "Apartar" guarda la mesa hasta que lleguen.</p>
          </div>
        </div>
      )}
    </div>
    )}

      {/* Accept-additions modal — allows caja to optionally update the ETA */}
      {addEtaPicker && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={() => setAddEtaPicker(null)}>
          <div className="w-full max-w-md rounded-t-3xl bg-white p-5 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-1 flex items-center justify-between">
              <h3 className="text-base font-bold">✓ Aceptar productos adicionales</h3>
              <button onClick={() => setAddEtaPicker(null)} className="text-neutral-400">✕</button>
            </div>
            <p className="mb-1 text-xs text-neutral-500">#{orderCode(addEtaPicker.id)} · {addEtaPicker.customerName}</p>
            <ul className="mb-3 space-y-0.5 text-sm text-neutral-700">
              {(addEtaPicker.pendingAdditions ?? []).map((it, i) => (
                <li key={i}>➕ {it.qty}× {it.name}</li>
              ))}
            </ul>
            <p className="mb-2 text-xs font-semibold text-neutral-500">
              {addEtaPicker.type === "delivery" ? "ACTUALIZAR TIEMPO ESTIMADO (OPCIONAL)" : "ACTUALIZAR HORA DE RECOGIDA (OPCIONAL)"}
            </p>
            {addEtaPicker.type === "delivery" ? (
              <div>
                <div className="mb-2 flex gap-2">
                  {["15", "20", "30", "45", "60"].map((v) => (
                    <button key={v} type="button" onClick={() => setAddEtaInput(v)}
                      className={`flex-1 rounded-xl border py-2 text-sm font-semibold ${addEtaInput === v ? "border-blue-500 bg-blue-50 text-blue-700" : "border-neutral-200 text-neutral-600"}`}>
                      {v}
                    </button>
                  ))}
                </div>
                <input value={addEtaInput} onChange={(e) => setAddEtaInput(e.target.value)} placeholder="Otro (ej. 25)" className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm" />
              </div>
            ) : (
              <input type="time" value={addEtaInput} onChange={(e) => setAddEtaInput(e.target.value)} className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm" />
            )}
            <div className="mt-4 flex gap-2">
              <button type="button" disabled={busy === addEtaPicker.id}
                onClick={() => acceptAdditions(addEtaPicker, "")}
                className="flex-1 rounded-xl border border-neutral-200 py-2.5 text-sm font-semibold text-neutral-500 disabled:opacity-50">
                {busy === addEtaPicker.id ? "…" : "Sin cambios"}
              </button>
              <button type="button" disabled={busy === addEtaPicker.id}
                onClick={() => acceptAdditions(addEtaPicker, addEtaInput.trim())}
                className="flex-1 rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white disabled:opacity-50">
                {busy === addEtaPicker.id ? "…" : "✓ Aceptar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
