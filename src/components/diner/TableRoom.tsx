"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { CurrencyCode, TableItem } from "@/lib/types";
import { formatMoney } from "@/lib/currency";
import { useTableSession } from "./table-session";
import { useCart } from "./cart-store";

interface Suggestion { id: string; name: string; price: number; imageUrl?: string }

export default function TableRoom({
  slug, mesa, baseCurrency, primaryColor, transfer, payments, suggestions,
}: {
  slug: string; mesa: string; baseCurrency: CurrencyCode; primaryColor: string;
  transfer?: { bank?: string; clabe?: string; holder?: string };
  payments?: { transfer?: boolean; card?: boolean };
  suggestions?: Suggestion[];
}) {
  const ts = useTableSession(slug, mesa);
  const router = useRouter();
  const cart = useCart(slug);
  const [finalizing, setFinalizing] = useState(false);
  const [closing, setClosing] = useState(false);
  const [showUpsell, setShowUpsell] = useState(false);
  const sugList = (suggestions ?? []).slice(0, 4); // exactly what the owner marked
  const allowTransfer = payments?.transfer ?? true;
  const allowCard = payments?.card ?? false;
  const [payMethod, setPayMethod] = useState<"efectivo" | "transferencia" | "tarjeta">("efectivo");
  const [copied, setCopied] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const money = (n: number) => formatMoney(n, baseCurrency);

  // Leave the table for good: forget this device's session + cart and show the
  // "finished" screen. To order again they scan the table QR (a fresh session).
  function finish() {
    ts.leave();
    try { localStorage.removeItem(`mesa:cart:${slug}`); } catch { /* ignore */ }
    setFinished(true);
  }

  const hasTransfer = Boolean(transfer && (transfer.clabe || transfer.bank || transfer.holder));
  function copy(text: string, key: string) {
    // navigator.clipboard only works on https; fall back to execCommand for http (LAN/phone).
    try {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text).catch(() => {});
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
    } catch { /* ignore */ }
    setCopied(key);
    setTimeout(() => setCopied(null), 1400);
  }

  function newOrder() {
    ts.leave(); // forget this (closed) session so a fresh one starts
    try { localStorage.removeItem(`mesa:cart:${slug}`); } catch { /* ignore */ }
    router.push(`/r/${slug}?mesa=${encodeURIComponent(mesa)}`);
  }

  useEffect(() => {
    document.documentElement.style.setProperty("--brand", primaryColor);
  }, [primaryColor]);

  const session = ts.session;

  if (finished) {
    return (
      <div className="mx-auto grid min-h-screen max-w-md place-items-center bg-[#faf8f5] p-6 text-center">
        <div>
          <p className="text-5xl">🙌</p>
          <h1 className="mt-3 text-xl font-bold">¡Gracias por tu visita!</h1>
          <p className="mt-2 text-sm text-neutral-500">Tu mesa se cerró. Para pedir de nuevo, escanea el <b>QR de tu mesa</b>.</p>
          <Link href={`/r/${slug}`} className="mt-5 inline-block rounded-full bg-brand px-6 py-2.5 text-sm font-semibold" style={{ color: "var(--brand-fg)" }}>
            Ver el menú
          </Link>
        </div>
      </div>
    );
  }

  if (!ts.loading && !ts.joined) {
    return (
      <div className="mx-auto grid min-h-screen max-w-md place-items-center p-6 text-center">
        <div>
          <p className="text-5xl">🍽️</p>
          <p className="mt-3 text-neutral-500">Únete a la mesa desde el menú para pedir en grupo.</p>
          <Link href={`/r/${slug}?mesa=${encodeURIComponent(mesa)}`} className="mt-4 inline-block rounded-full bg-brand px-5 py-2 text-sm font-semibold" style={{ color: "var(--brand-fg)" }}>
            Ir al menú de la Mesa {mesa}
          </Link>
        </div>
      </div>
    );
  }

  if (!session) {
    return <div className="grid min-h-screen place-items-center text-neutral-400">…</div>;
  }

  const participants = session.participants;
  const history = session.history ?? [];
  const roundsSent = session.orderIds?.length ?? 0;
  const closed = session.status === "closed";
  const readyCount = participants.filter((p) => p.ready).length;
  const hasPending = participants.some((p) => p.items.length > 0);
  const anyReady = participants.some((p) => p.ready && p.items.length > 0);
  const myName = ts.me?.name;

  // Account grouped by who each dish is FOR (bill split), across every round + the current one.
  type Line = { item: TableItem; by?: string; sent: boolean };
  const groups = new Map<string, { subtotal: number; lines: Line[] }>();
  const push = (eater: string, item: TableItem, by: string | undefined, sent: boolean) => {
    const g = groups.get(eater) ?? { subtotal: 0, lines: [] };
    g.subtotal += item.unitPrice * item.qty;
    g.lines.push({ item, by, sent });
    groups.set(eater, g);
  };
  for (const it of history) push(it.forName || "—", it, undefined, true);
  for (const p of participants) for (const it of p.items) push((it.forName?.trim() || p.name), it, p.name, false);
  const eaterGroups = Array.from(groups.entries());
  const tableTotal = eaterGroups.reduce((s, [, g]) => s + g.subtotal, 0);

  async function sendNow() {
    if (!confirm("¿Enviar el pedido de la mesa ahora con lo que ya pidieron? Quien no haya pedido quedará fuera de esta ronda.")) return;
    setFinalizing(true);
    try { await ts.finalize(); } finally { setFinalizing(false); }
  }
  function onBillClick() {
    // Last-chance upsell: show exactly the products the owner marked.
    if (sugList.length) setShowUpsell(true);
    else doClose();
  }
  async function doClose() {
    setClosing(true);
    try { await ts.requestBill(); } finally { setClosing(false); setShowUpsell(false); }
  }
  function addSuggestion(s: Suggestion) {
    cart.add({ productId: s.id, name: s.name, unitPrice: s.price, imageUrl: s.imageUrl });
    setShowUpsell(false);
    router.push(`/r/${slug}/cart?mesa=${encodeURIComponent(mesa)}`);
  }

  // ---- Final bill ----
  if (closed) {
    return (
      <div className="mx-auto min-h-screen max-w-md bg-[#faf8f5] pb-10">
        <header className="sticky top-0 z-10 border-b bg-white px-4 py-3">
          <h1 className="font-semibold">🧾 La cuenta · Mesa {mesa}</h1>
        </header>
        <div className="m-3 rounded-2xl bg-white p-4 text-center shadow-sm">
          <p className="text-sm text-neutral-500">Muestra esta pantalla al mesero para pagar.</p>
          <p className="mt-2 text-3xl font-black">{money(tableTotal)}</p>
          <p className="text-xs text-neutral-400">Total de la mesa</p>
        </div>

        {/* Método de pago */}
        <div className="m-3 rounded-2xl bg-white p-4 shadow-sm">
          <p className="mb-2 text-sm font-semibold">¿Cómo van a pagar?</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPayMethod("efectivo")}
              className={`flex-1 rounded-xl border py-2.5 text-sm font-semibold ${payMethod === "efectivo" ? "border-brand bg-brand/10 text-brand" : "border-neutral-200 text-neutral-500"}`}
            >
              💵 Efectivo
            </button>
            {allowTransfer && (
              <button
                type="button"
                onClick={() => setPayMethod("transferencia")}
                className={`flex-1 rounded-xl border py-2.5 text-sm font-semibold ${payMethod === "transferencia" ? "border-brand bg-brand/10 text-brand" : "border-neutral-200 text-neutral-500"}`}
              >
                🏦 Transferencia
              </button>
            )}
            {allowCard && (
              <button
                type="button"
                onClick={() => setPayMethod("tarjeta")}
                className={`flex-1 rounded-xl border py-2.5 text-sm font-semibold ${payMethod === "tarjeta" ? "border-brand bg-brand/10 text-brand" : "border-neutral-200 text-neutral-500"}`}
              >
                💳 Tarjeta
              </button>
            )}
          </div>

          {payMethod === "efectivo" && (
            <p className="mt-3 text-center text-xs text-neutral-500">Paga en efectivo directamente con el mesero.</p>
          )}
          {payMethod === "tarjeta" && (
            <p className="mt-3 text-center text-xs text-neutral-500">Paga con tarjeta en la terminal del mesero.</p>
          )}

          {payMethod === "transferencia" && (
            hasTransfer ? (
              <div className="mt-3 space-y-2 rounded-xl bg-neutral-50 p-3">
                <p className="text-xs font-semibold text-neutral-500">Transfiere a esta cuenta y muestra el comprobante al mesero:</p>
                {transfer?.bank && <CopyRow label="Banco" value={transfer.bank} k="bank" copied={copied} onCopy={copy} />}
                {transfer?.holder && <CopyRow label="Titular" value={transfer.holder} k="holder" copied={copied} onCopy={copy} />}
                {transfer?.clabe && <CopyRow label="CLABE / Cuenta" value={transfer.clabe} k="clabe" copied={copied} onCopy={copy} big />}
                <div className="flex items-center justify-between border-t pt-2 text-sm">
                  <span className="font-semibold text-neutral-600">Monto</span>
                  <button type="button" onClick={() => copy(String(tableTotal), "amount")} className="font-bold text-brand">
                    {money(tableTotal)} {copied === "amount" ? "✓" : "📋"}
                  </button>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-center text-xs text-neutral-500">
                El restaurante aún no configuró datos de transferencia. Paga en efectivo o pregúntale al mesero.
              </p>
            )
          )}
        </div>

        <div className="space-y-2 px-3">
          <p className="text-xs font-semibold text-neutral-400">POR PERSONA</p>
          {eaterGroups.map(([eater, g]) => (
            <div key={eater} className="rounded-2xl bg-white p-3 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">{eater}{eater === myName ? " (tú)" : ""}</span>
                <span className="text-sm font-black">{money(g.subtotal)}</span>
              </div>
              <ul className="mt-1 space-y-0.5 text-xs text-neutral-500">
                {g.lines.map(({ item }, idx) => (
                  <li key={idx} className="flex justify-between">
                    <span>{item.qty}× {item.name}</span>
                    <span>{money(item.unitPrice * item.qty)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="px-4 pt-3 text-center text-[11px] text-neutral-400">
          El pago se realiza en la mesa con el mesero. Cada quien ve lo suyo para dividir o que uno pague y le transfieran.
        </p>

        <div className="px-3 pt-4">
          <button
            type="button"
            onClick={finish}
            className="w-full rounded-2xl bg-emerald-600 py-3 text-center text-base font-bold text-white"
          >
            ✓ Finalizar
          </button>
          <p className="mt-1.5 text-center text-[11px] text-neutral-400">
            Al finalizar, sales de la mesa. Para pedir de nuevo, escanea el QR de tu mesa.
          </p>
          <button
            type="button"
            onClick={newOrder}
            className="mt-3 w-full text-center text-xs font-semibold text-neutral-400 underline"
          >
            ➕ Hacer otra ronda (misma mesa)
          </button>
        </div>
      </div>
    );
  }

  // ---- Active session ----
  const betweenRounds = roundsSent > 0 && !hasPending;

  return (
    <div className="mx-auto min-h-screen max-w-md bg-[#faf8f5] pb-32">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b bg-white px-4 py-3">
        <Link href={`/r/${slug}?mesa=${encodeURIComponent(mesa)}`} className="text-neutral-500">←</Link>
        <div>
          <h1 className="font-semibold">Mesa {mesa}</h1>
          <p className="text-[11px] text-neutral-400">
            {participants.length}/{session.partySize} personas{roundsSent > 0 ? ` · ${roundsSent} ronda${roundsSent === 1 ? "" : "s"} enviada${roundsSent === 1 ? "" : "s"}` : ""}
          </p>
        </div>
      </header>

      {/* Status banner */}
      {betweenRounds ? (
        <div className="m-3 rounded-2xl bg-emerald-50 p-4 text-center">
          <p className="text-2xl">✅</p>
          <p className="mt-1 font-bold text-emerald-800">Ronda {roundsSent} enviada a la cocina</p>
          <p className="text-sm text-emerald-700">¿Quieren pedir otra ronda, o la cuenta?</p>
        </div>
      ) : (
        <div className="m-3 rounded-2xl bg-white p-4 text-center shadow-sm">
          <p className="font-semibold">{roundsSent > 0 ? `Ronda ${roundsSent + 1}` : "Esperando a que todos pidan…"}</p>
          <p className="mt-0.5 text-sm text-neutral-500">
            {readyCount} de {session.partySize} ya enviaron su pedido. La mesa se envía sola cuando todos están listos.
          </p>
        </div>
      )}

      {/* Who is at the table */}
      <div className="px-3">
        <p className="mb-1 text-xs font-semibold text-neutral-400">EN LA MESA</p>
        <div className="flex flex-wrap gap-1.5">
          {participants.map((p) => (
            <span key={p.id} className={`rounded-full px-2.5 py-1 text-xs font-medium ${p.ready ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
              {p.ready ? "✓" : "…"} {p.name}{ts.me?.id === p.id ? " (tú)" : ""}
            </span>
          ))}
        </div>
      </div>

      {/* Account by person */}
      <div className="mt-3 space-y-2 px-3">
        <p className="text-xs font-semibold text-neutral-400">POR PERSONA</p>
        {eaterGroups.length === 0 && (
          <p className="rounded-2xl bg-white p-4 text-center text-sm text-neutral-400 shadow-sm">
            Aún nadie ha pedido.
          </p>
        )}
        {eaterGroups.map(([eater, g]) => (
          <div key={eater} className="rounded-2xl bg-white p-3 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold">
                {eater}{eater === myName ? <span className="text-[11px] font-normal text-neutral-400"> (tú)</span> : null}
              </span>
              <span className="text-sm font-bold">{money(g.subtotal)}</span>
            </div>
            <ul className="mt-1.5 space-y-0.5 text-sm text-neutral-600">
              {g.lines.map(({ item, by, sent }, idx) => (
                <li key={idx} className="flex justify-between">
                  <span>
                    {item.qty}× {item.name}
                    {item.notes ? <span className="text-neutral-400"> · {item.notes}</span> : null}
                    {by && by !== eater ? <span className="text-neutral-400"> · pidió {by}</span> : null}
                    {!sent ? <span className="text-amber-600"> · por enviar</span> : null}
                  </span>
                  <span className="font-medium">{money(item.unitPrice * item.qty)}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {/* Table total */}
      <div className="mx-3 mt-3 flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm">
        <span className="font-semibold">Total de la mesa</span>
        <span className="text-lg font-black">{money(tableTotal)}</span>
      </div>

      {/* Actions */}
      <div className="fixed bottom-0 left-1/2 w-full max-w-md -translate-x-1/2 space-y-2 border-t bg-white p-3">
        {!ts.me?.ready ? (
          <Link
            href={betweenRounds
              ? `/r/${slug}?mesa=${encodeURIComponent(mesa)}&nuevaRonda=1`
              : `/r/${slug}/cart?mesa=${encodeURIComponent(mesa)}`}
            className="block w-full rounded-2xl bg-brand py-3 text-center text-base font-bold"
            style={{ color: "var(--brand-fg)" }}
          >
            {betweenRounds ? "Pedir otra ronda" : "Agregar / enviar mi pedido"}
          </Link>
        ) : (
          <Link
            href={`/r/${slug}?mesa=${encodeURIComponent(mesa)}`}
            className="block w-full rounded-2xl border border-neutral-200 py-2.5 text-center text-sm font-semibold text-neutral-600"
          >
            Seguir agregando
          </Link>
        )}
        {anyReady && (
          <button
            type="button"
            onClick={sendNow}
            disabled={finalizing}
            className="w-full rounded-2xl border border-brand py-2.5 text-sm font-semibold text-brand disabled:opacity-50"
          >
            {finalizing ? "…" : "Enviar pedido de la mesa ahora"}
          </button>
        )}
        {roundsSent > 0 && !hasPending && (
          <button
            type="button"
            onClick={onBillClick}
            disabled={closing}
            className="w-full rounded-2xl bg-neutral-900 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {closing ? "…" : "🧾 Pedir la cuenta"}
          </button>
        )}
      </div>

      {/* Last-chance upsell before closing the bill — exactly what the owner chose */}
      {showUpsell && sugList.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={() => setShowUpsell(false)}>
          <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5" onClick={(e) => e.stopPropagation()}>
            <p className="text-center text-base font-bold">🍰 ¿No te vayas sin probar…?</p>
            <p className="mb-3 text-center text-xs text-neutral-400">Recomendados por el restaurante</p>
            <div className="space-y-2">
              {sugList.map((s) => (
                <div key={s.id} className="flex items-center gap-3 rounded-2xl border border-neutral-100 p-2.5">
                  {s.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={s.imageUrl} alt={s.name} className="h-16 w-16 rounded-xl object-cover" />
                  ) : (
                    <div className="grid h-16 w-16 place-items-center rounded-xl bg-neutral-100 text-2xl">🍰</div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{s.name}</p>
                    <p className="text-sm font-bold text-brand">{money(s.price)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => addSuggestion(s)}
                    className="shrink-0 rounded-full bg-brand px-4 py-2 text-xs font-bold"
                    style={{ color: "var(--brand-fg)" }}
                  >
                    + Agregar
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={doClose}
              disabled={closing}
              className="mt-3 w-full rounded-2xl border border-neutral-200 py-2.5 text-sm font-semibold text-neutral-600 disabled:opacity-50"
            >
              {closing ? "…" : "No, pedir la cuenta"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function CopyRow({
  label, value, k, copied, onCopy, big,
}: {
  label: string; value: string; k: string;
  copied: string | null; onCopy: (text: string, key: string) => void; big?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => onCopy(value, k)}
      className="flex w-full items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-left"
    >
      <span className="min-w-0">
        <span className="block text-[11px] text-neutral-400">{label}</span>
        <span className={`block truncate font-semibold text-neutral-800 ${big ? "text-base tracking-wide" : "text-sm"}`}>{value}</span>
      </span>
      <span className="shrink-0 text-xs font-semibold text-brand">{copied === k ? "✓ Copiado" : "📋 Copiar"}</span>
    </button>
  );
}
