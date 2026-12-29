"use client";

import { useCallback, useEffect, useState } from "react";
import type { CancelRequest } from "@/lib/types";
import QRCode from "qrcode";
import { formatMoney } from "@/lib/currency";
import type { CurrencyCode } from "@/lib/types";
import PendingOrders from "./PendingOrders";
import FulfillmentPanel from "./FulfillmentPanel";
import DaySales from "./DaySales";
import QuickSaleModal from "./QuickSaleModal";
import FloorMap from "./FloorMap";

function isReservationLate(arrivalTime: string | null | undefined): boolean {
  if (!arrivalTime) return false;
  const [h, m] = arrivalTime.split(":").map(Number);
  if (isNaN(h) || isNaN(m)) return false;
  const deadline = new Date();
  deadline.setHours(h, m, 0, 0);
  deadline.setMinutes(deadline.getMinutes() + 10);
  return Date.now() > deadline.getTime();
}

interface TableRow { id: string; label: string; mesa: string; partySize: number; status: string; arrivalTime?: string | null; people: number; rounds: number; hasItems: boolean; }
interface BillLine { productId?: string; name: string; qty: number; unitPrice: number; notes?: string; modifiers?: { groupName: string; optionName: string; price: number }[]; }
interface BillPerson { eater: string; subtotal: number; lines: BillLine[]; }
interface Bill {
  table: { id: string; mesa: string; label: string; partySize: number; people: number; createdAt: string };
  cancelRequests?: CancelRequest[];
  people: BillPerson[];
  total: number;
  customerPhone?: string | null;
  restaurant: { name: string; phone: string | null; slug: string; currency: CurrencyCode };
}

const BILLETES = [1000, 500, 200, 100, 50, 20];
const MONEDAS = [20, 10, 5, 2, 1, 0.5];

function AperturaCajaModal({ restaurantId, currency, onClose }: { restaurantId?: string; currency: CurrencyCode; onClose: () => void }) {
  const [denoms, setDenoms] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState("");
  const [onlyTotal, setOnlyTotal] = useState(false);
  const [manualTotal, setManualTotal] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [cajaYaAbierta, setCajaYaAbierta] = useState(false);
  const [checkingCaja, setCheckingCaja] = useState(true);

  useEffect(() => {
    fetch("/api/admin/cash-cuts" + (restaurantId ? `?restaurantId=${restaurantId}` : ""))
      .then((r) => r.json())
      .then((d) => {
        const today = new Date().toDateString();
        const cuts = (d.cuts ?? []) as { type?: string; created_at: string }[];
        const todayCuts = cuts.filter((c) => new Date(c.created_at).toDateString() === today);
        const lastApertura = todayCuts.find((c) => c.type === "apertura");
        if (lastApertura) {
          const lastAperturaTime = new Date(lastApertura.created_at).getTime();
          const hasCorteAfter = todayCuts.some((c) => c.type !== "apertura" && new Date(c.created_at).getTime() > lastAperturaTime);
          if (!hasCorteAfter) setCajaYaAbierta(true);
        }
      })
      .catch(() => {})
      .finally(() => setCheckingCaja(false));
  }, [restaurantId]);

  const counted = onlyTotal
    ? parseFloat(manualTotal) || 0
    : [...BILLETES, ...MONEDAS].reduce((sum, d) => sum + d * (denoms[String(d)] || 0), 0);

  const setDenom = (d: number, v: string) => {
    const n = parseInt(v) || 0;
    setDenoms((prev) => ({ ...prev, [String(d)]: n }));
  };

  async function handleSave() {
    setSaving(true);
    await fetch("/api/admin/cash-cuts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        restaurantId, notes, type: "apertura",
        expectedCash: 0, countedCash: counted, denominations: denoms,
      }),
    });
    setSaving(false);
    setSaved(true);
  }

  const fmt = (n: number) => formatMoney(n, currency);

  if (checkingCaja) return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl">
        <p className="text-sm text-neutral-500">Verificando estado de caja…</p>
      </div>
    </div>
  );

  if (cajaYaAbierta) return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl">
        <div className="text-5xl mb-3">⚠️</div>
        <p className="text-lg font-bold text-neutral-800">Ya hay una caja abierta</p>
        <p className="text-sm text-neutral-500 mt-1">Cierra el turno actual haciendo un <strong>Corte de Caja</strong> antes de abrir una nueva.</p>
        <button onClick={onClose} className="mt-4 w-full rounded-xl bg-neutral-800 py-2 text-sm font-semibold text-white">
          Entendido
        </button>
      </div>
    </div>
  );

  if (saved) return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl">
        <div className="text-5xl mb-3">✅</div>
        <p className="text-lg font-bold text-neutral-800">Caja abierta</p>
        <p className="text-sm text-neutral-500 mt-1">Fondo inicial: <strong>{fmt(counted)}</strong></p>
        <button onClick={onClose} className="mt-4 w-full rounded-xl bg-[#E8552A] py-2 text-sm font-semibold text-white">
          Cerrar
        </button>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4">
      <div className="my-4 w-full max-w-lg rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
          <h2 className="font-bold text-neutral-800">📂 Apertura de Caja</h2>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-700">✕</button>
        </div>
        <div className="p-5 space-y-5">
          <p className="text-sm text-neutral-500">Registra el fondo inicial con el que se abre la caja.</p>

          <label className="flex items-center gap-3 cursor-pointer select-none">
            <div
              onClick={() => setOnlyTotal((v) => !v)}
              className={`relative h-6 w-11 rounded-full transition-colors ${onlyTotal ? "bg-[#E8552A]" : "bg-neutral-200"}`}
            >
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${onlyTotal ? "translate-x-5" : "translate-x-0.5"}`} />
            </div>
            <span className="text-sm text-neutral-700">Capturar solo el total</span>
          </label>

          {onlyTotal ? (
            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1">Fondo inicial</label>
              <input
                type="number" min="0" step="0.01"
                value={manualTotal}
                onChange={(e) => setManualTotal(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-[#E8552A]"
                placeholder="0.00"
              />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-neutral-500 mb-2">Billetes</p>
                <div className="space-y-2">
                  {BILLETES.map((d) => (
                    <div key={d} className="flex items-center gap-2">
                      <span className="w-20 text-sm text-neutral-600">${d.toLocaleString()}</span>
                      <span className="text-neutral-300">×</span>
                      <input
                        type="number" min="0"
                        value={denoms[String(d)] ?? ""}
                        onChange={(e) => setDenom(d, e.target.value)}
                        className="w-16 rounded-lg border border-neutral-200 px-2 py-1 text-sm text-center focus:outline-none focus:ring-1 focus:ring-[#E8552A]"
                        placeholder="0"
                      />
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-neutral-500 mb-2">Monedas</p>
                <div className="space-y-2">
                  {MONEDAS.map((d) => (
                    <div key={d} className="flex items-center gap-2">
                      <span className="w-20 text-sm text-neutral-600">${d.toLocaleString()}</span>
                      <span className="text-neutral-300">×</span>
                      <input
                        type="number" min="0"
                        value={denoms[String(d)] ?? ""}
                        onChange={(e) => setDenom(d, e.target.value)}
                        className="w-16 rounded-lg border border-neutral-200 px-2 py-1 text-sm text-center focus:outline-none focus:ring-1 focus:ring-[#E8552A]"
                        placeholder="0"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="rounded-xl bg-neutral-50 p-4">
            <div className="flex justify-between text-sm">
              <span className="font-semibold text-neutral-700">Fondo inicial</span>
              <span className="font-bold text-lg text-[#E8552A]">{fmt(counted)}</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Notas opcionales</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8552A]"
              placeholder="Observaciones…"
            />
          </div>

          <div className="flex gap-3">
            <button onClick={onClose} className="flex-1 rounded-xl border border-neutral-200 py-2 text-sm font-semibold text-neutral-600 hover:bg-neutral-50">
              Cancelar
            </button>
            <button onClick={handleSave} disabled={saving} className="flex-1 rounded-xl bg-[#E8552A] py-2 text-sm font-semibold text-white disabled:opacity-50">
              {saving ? "Guardando…" : "Abrir caja"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CorteCajaModal({ restaurantId, currency, onClose }: { restaurantId?: string; currency: CurrencyCode; onClose: () => void }) {
  const [denoms, setDenoms] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState("");
  const [expectedCash, setExpectedCash] = useState<number | null>(null);
  const [salesCard, setSalesCard] = useState(0);
  const [salesTransfer, setSalesTransfer] = useState(0);
  const [salesCash, setSalesCash] = useState(0);
  const [salesTotal, setSalesTotal] = useState(0);
  const [fondoInicial, setFondoInicial] = useState(0);
  const [onlyTotal, setOnlyTotal] = useState(false);
  const [manualTotal, setManualTotal] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loadingExpected, setLoadingExpected] = useState(true);
  const [activeTables, setActiveTables] = useState<string[]>([]);
  const [pendingOrders, setPendingOrders] = useState(0);
  const [kioskOrders, setKioskOrders] = useState<{ id: string; customerName?: string; total: number; items: { name: string; qty: number }[]; createdAt: string }[]>([]);
  const [confirmingKiosk, setConfirmingKiosk] = useState<string | null>(null);
  const [lastCut, setLastCut] = useState<{ counted_cash: number; expected_cash: number; difference: number; created_at: string; created_by?: string; notes?: string; type?: string } | null>(null);
  const [forceNew, setForceNew] = useState(false);

  useEffect(() => {
    // Check if there's already a corte today (after the last apertura)
    fetch("/api/admin/cash-cuts" + (restaurantId ? `?restaurantId=${restaurantId}` : ""))
      .then((r) => r.json())
      .then((d) => {
        const today = new Date().toDateString();
        const cuts = (d.cuts ?? []) as { type?: string; created_at: string; counted_cash: number; expected_cash: number; difference: number; created_by?: string; notes?: string }[];
        const todayCuts = cuts.filter((c) => new Date(c.created_at).toDateString() === today);
        // Find the last apertura today
        const lastApertura = todayCuts.find((c) => c.type === "apertura");
        const lastAperturaTime = lastApertura ? new Date(lastApertura.created_at).getTime() : 0;
        // Only show a previous corte if it was saved AFTER the last apertura
        const todayCorte = todayCuts.find((c) =>
          c.type !== "apertura" && new Date(c.created_at).getTime() > lastAperturaTime
        );
        if (todayCorte) setLastCut(todayCorte);
      })
      .catch(() => {});

    fetch("/api/admin/cash-cuts/expected" + (restaurantId ? `?restaurantId=${restaurantId}` : ""))
      .then((r) => r.json())
      .then((d) => {
        setExpectedCash(d.expectedCash ?? 0);
        setSalesCash(d.salesCash ?? 0);
        setSalesCard(d.salesCard ?? 0);
        setSalesTransfer(d.salesTransfer ?? 0);
        setSalesTotal(d.salesTotal ?? 0);
        setFondoInicial(d.fondoInicial ?? 0);
      })
      .catch(() => setExpectedCash(0))
      .finally(() => setLoadingExpected(false));

    // Check active tables
    fetch("/api/admin/table-sessions")
      .then((r) => r.json())
      .then((d) => {
        const active = (d.sessions ?? []).filter((s: { status: string; label: string }) =>
          s.status === "open" || s.status === "seated"
        );
        setActiveTables(active.map((s: { label: string }) => s.label));
      })
      .catch(() => {});

    // Check pending/preparing orders + kiosk orders
    fetch("/api/admin/orders/list")
      .then((r) => r.json())
      .then((d) => {
        const all = (d.orders ?? []) as { id: string; status: string; tableLabel?: string; customerName?: string; total: number; items: { name: string; qty: number }[]; createdAt: string }[];
        const open = all.filter((o) =>
          ["pending", "pending_confirmation", "preparing"].includes(o.status)
        );
        setPendingOrders(open.length);
        // Kiosk orders: pending_confirmation + tableLabel === "Kiosco"
        const kiosk = all.filter((o) => o.status === "pending_confirmation" && o.tableLabel === "Kiosco");
        setKioskOrders(kiosk);
      })
      .catch(() => {});
  }, [restaurantId]);

  const counted = onlyTotal
    ? parseFloat(manualTotal) || 0
    : [...BILLETES, ...MONEDAS].reduce((sum, d) => sum + d * (denoms[String(d)] || 0), 0);

  const difference = counted - (expectedCash ?? 0);

  const setDenom = (d: number, v: string) => {
    const n = parseInt(v) || 0;
    setDenoms((prev) => ({ ...prev, [String(d)]: n }));
  };

  async function confirmKioskOrder(orderId: string) {
    setConfirmingKiosk(orderId);
    await fetch(`/api/admin/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "received" }),
    });
    setKioskOrders((prev) => prev.filter((o) => o.id !== orderId));
    setConfirmingKiosk(null);
  }

  async function handleSave() {
    setSaving(true);
    await fetch("/api/admin/cash-cuts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restaurantId, notes, expectedCash, countedCash: counted, denominations: denoms }),
    });
    setSaving(false);
    setSaved(true);
  }

  const fmt = (n: number) => formatMoney(n, currency);

  if (saved) return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl">
        <div className="text-5xl mb-3">✅</div>
        <p className="text-lg font-bold text-neutral-800">Corte guardado</p>
        <p className="text-sm text-neutral-500 mt-1">
          Contado: <strong>{fmt(counted)}</strong> · Esperado: <strong>{fmt(expectedCash ?? 0)}</strong>
        </p>
        <p className={`mt-1 text-sm font-semibold ${difference >= 0 ? "text-emerald-600" : "text-red-600"}`}>
          {difference >= 0 ? "Sobrante" : "Faltante"}: {fmt(Math.abs(difference))}
        </p>
        <button onClick={onClose} className="mt-4 w-full rounded-xl bg-[#E8552A] py-2 text-sm font-semibold text-white">
          Cerrar
        </button>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4">
      <div className="my-4 w-full max-w-lg rounded-2xl bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
          <h2 className="font-bold text-neutral-800">🏧 Corte de Caja</h2>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-700">✕</button>
        </div>

        <div className="p-5 space-y-5">
          {/* Corte ya guardado hoy */}
          {lastCut && !forceNew && (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-emerald-800">✅ Corte guardado hoy</p>
                  <span className="text-xs text-emerald-600">
                    {new Date(lastCut.created_at).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}
                    {lastCut.created_by ? ` · ${lastCut.created_by}` : ""}
                  </span>
                </div>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between"><span className="text-emerald-700">Efectivo esperado</span><span className="font-semibold">{fmt(lastCut.expected_cash)}</span></div>
                  <div className="flex justify-between"><span className="text-emerald-700">Total contado</span><span className="font-semibold">{fmt(lastCut.counted_cash)}</span></div>
                  <div className="flex justify-between border-t border-emerald-200 pt-1 mt-1">
                    <span className="font-bold">{lastCut.difference >= 0 ? "Sobrante" : "Faltante"}</span>
                    <span className={`font-bold ${lastCut.difference >= 0 ? "text-emerald-700" : "text-red-600"}`}>
                      {lastCut.difference >= 0 ? "+" : ""}{fmt(lastCut.difference)}
                    </span>
                  </div>
                </div>
                {lastCut.notes && <p className="text-xs text-emerald-600 italic">"{lastCut.notes}"</p>}
              </div>
              <button onClick={() => setForceNew(true)} className="w-full rounded-xl border border-neutral-200 py-2.5 text-sm font-semibold text-neutral-600 hover:bg-neutral-50">
                + Registrar otro corte
              </button>
              <button onClick={onClose} className="w-full rounded-xl bg-[#E8552A] py-3 text-sm font-bold text-white">
                Cerrar
              </button>
            </div>
          )}

          {/* Formulario de nuevo corte */}
          {(!lastCut || forceNew) && <>

          {/* Toggle solo total */}
          <label className="flex items-center gap-3 cursor-pointer select-none">
            <div
              onClick={() => setOnlyTotal((v) => !v)}
              className={`relative h-6 w-11 rounded-full transition-colors ${onlyTotal ? "bg-[#E8552A]" : "bg-neutral-200"}`}
            >
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${onlyTotal ? "translate-x-5" : "translate-x-0.5"}`} />
            </div>
            <span className="text-sm text-neutral-700">Capturar solo el total</span>
          </label>

          {onlyTotal ? (
            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1">Total contado</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={manualTotal}
                onChange={(e) => setManualTotal(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-[#E8552A]"
                placeholder="0.00"
              />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              {/* Billetes */}
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-neutral-500 mb-2">Billetes</p>
                <div className="space-y-2">
                  {BILLETES.map((d) => (
                    <div key={d} className="flex items-center gap-2">
                      <span className="w-20 text-sm text-neutral-600">${d.toLocaleString()}</span>
                      <span className="text-neutral-300">×</span>
                      <input
                        type="number" min="0"
                        value={denoms[String(d)] ?? ""}
                        onChange={(e) => setDenom(d, e.target.value)}
                        className="w-16 rounded-lg border border-neutral-200 px-2 py-1 text-sm text-center focus:outline-none focus:ring-1 focus:ring-[#E8552A]"
                        placeholder="0"
                      />
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-xs font-semibold text-neutral-500">
                  Subtotal: {fmt(BILLETES.reduce((s, d) => s + d * (denoms[String(d)] || 0), 0))}
                </p>
              </div>
              {/* Monedas */}
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-neutral-500 mb-2">Monedas</p>
                <div className="space-y-2">
                  {MONEDAS.map((d) => (
                    <div key={d} className="flex items-center gap-2">
                      <span className="w-20 text-sm text-neutral-600">${d.toLocaleString()}</span>
                      <span className="text-neutral-300">×</span>
                      <input
                        type="number" min="0"
                        value={denoms[String(d)] ?? ""}
                        onChange={(e) => setDenom(d, e.target.value)}
                        className="w-16 rounded-lg border border-neutral-200 px-2 py-1 text-sm text-center focus:outline-none focus:ring-1 focus:ring-[#E8552A]"
                        placeholder="0"
                      />
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-xs font-semibold text-neutral-500">
                  Subtotal: {fmt(MONEDAS.reduce((s, d) => s + d * (denoms[String(d)] || 0), 0))}
                </p>
              </div>
            </div>
          )}

          {/* Advertencias de mesas/pedidos abiertos */}
          {(activeTables.length > 0 || pendingOrders > 0) && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2">
              <p className="text-sm font-bold text-amber-800">⚠️ Atención antes de cerrar</p>
              {activeTables.length > 0 && (
                <p className="text-sm text-amber-700">
                  <strong>{activeTables.length} mesa{activeTables.length > 1 ? "s" : ""} activa{activeTables.length > 1 ? "s" : ""}:</strong>{" "}
                  {activeTables.join(", ")}
                </p>
              )}
              {pendingOrders > 0 && (
                <p className="text-sm text-amber-700">
                  <strong>{pendingOrders} pedido{pendingOrders > 1 ? "s" : ""} pendiente{pendingOrders > 1 ? "s" : ""}</strong> sin cobrar o en preparación.
                </p>
              )}
              <p className="text-xs text-amber-600">Puedes continuar el corte, pero asegúrate de cobrar antes de cerrar.</p>
            </div>
          )}

          {/* Desglose ventas por método */}
          {!loadingExpected && salesTotal > 0 && (
            <div className="rounded-xl border border-neutral-100 p-4 space-y-1">
              <p className="text-xs font-bold uppercase tracking-widest text-neutral-500 mb-2">Ventas del día</p>
              <div className="flex justify-between text-sm">
                <span className="text-neutral-500">💵 Efectivo</span>
                <span className="font-semibold">{fmt(salesCash)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-neutral-500">💳 Tarjeta</span>
                <span className="font-semibold">{fmt(salesCard)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-neutral-500">📲 Transferencia</span>
                <span className="font-semibold">{fmt(salesTransfer)}</span>
              </div>
              <div className="flex justify-between text-sm border-t border-neutral-100 pt-1 mt-1">
                <span className="font-bold">Total ventas</span>
                <span className="font-bold text-neutral-800">{fmt(salesTotal)}</span>
              </div>
              {fondoInicial > 0 && (
                <div className="flex justify-between text-xs text-neutral-400 pt-1">
                  <span>Fondo inicial (apertura)</span>
                  <span>{fmt(fondoInicial)}</span>
                </div>
              )}
            </div>
          )}

          {/* Resumen conteo de caja */}
          <div className="rounded-xl bg-neutral-50 p-4 space-y-1">
            <div className="flex justify-between text-sm">
              <span className="text-neutral-500">Total contado en caja</span>
              <span className="font-bold text-neutral-800">{fmt(counted)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-neutral-500">Efectivo esperado</span>
              <span className="font-semibold text-neutral-700">{loadingExpected ? "…" : fmt(expectedCash ?? 0)}</span>
            </div>
            <div className="flex justify-between text-sm border-t border-neutral-200 pt-1 mt-1">
              <span className="font-semibold">{difference >= 0 ? "Sobrante" : "Faltante"}</span>
              <span className={`font-bold text-lg ${difference >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                {fmt(Math.abs(difference))}
              </span>
            </div>
          </div>

          {/* Notas */}
          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Notas opcionales</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8552A]"
              placeholder="Observaciones del corte…"
            />
          </div>

          {/* Botones */}
          <div className="flex gap-3">
            <button onClick={onClose} className="flex-1 rounded-xl border border-neutral-200 py-2 text-sm font-semibold text-neutral-600 hover:bg-neutral-50">
              Cancelar
            </button>
            <button onClick={handleSave} disabled={saving} className="flex-1 rounded-xl bg-[#E8552A] py-2 text-sm font-semibold text-white disabled:opacity-50">
              {saving ? "Guardando…" : "Guardar corte"}
            </button>
          </div>

          </>}
        </div>
      </div>
    </div>
  );
}

export default function CajaView({ restaurantName, slug, currency = "MXN", userRole }: { restaurantName?: string; slug?: string; currency?: import("@/lib/types").CurrencyCode; userRole?: string }) {
  const canManageCaja = userRole === "RESTAURANT_ADMIN" || userRole === "SUPER_ADMIN";
  const [rows, setRows] = useState<TableRow[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [bill, setBill] = useState<Bill | null>(null);
  const [loadingBill, setLoadingBill] = useState(false);
  const [closing, setClosing] = useState(false);
  const [closePhone, setClosePhone] = useState("");
  const [showQuickSale, setShowQuickSale] = useState(false);
  const [daySalesKey, setDaySalesKey] = useState(0);
  const [showCorte, setShowCorte] = useState(false);
  const [showApertura, setShowApertura] = useState(false);

  const loadList = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/table-sessions");
      const data = await res.json();
      setRows(data.sessions ?? []);
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    loadList();
    const t = setInterval(loadList, 15000); // keep the live table list fresh
    return () => clearInterval(t);
  }, [loadList]);

  async function seatTable(id: string) {
    await fetch("/api/admin/seat-table", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: id }),
    });
    loadList();
  }

  async function freeTable(id: string) {
    const row = rows.find((r) => r.id === id);
    if (!confirm(`Liberar ${row?.label ?? "mesa"}? La reserva se cancelara.`)) return;
    await fetch("/api/admin/table-sessions", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: id }),
    });
    loadList();
  }

  async function openTable(id: string) {
    setSelected(id);
    setBill(null);
    setLoadingBill(true);
    setClosePhone("");
    try {
      const res = await fetch(`/api/admin/table-sessions/${id}`);
      if (res.ok) {
        const data = await res.json();
        setBill(data);
        if (data.customerPhone) setClosePhone(data.customerPhone);
      }
    } finally {
      setLoadingBill(false);
    }
  }

  async function chargeAndFree() {
    if (!bill) return;
    if (!confirm(`Cobrar y liberar ${bill.table.label}? El QR quedara libre para el siguiente grupo.`)) return;
    setClosing(true);
    try {
      await fetch("/api/admin/table-sessions", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: bill.table.id, phone: closePhone.trim() || null }),
      });
      setRows((cur) => cur.filter((r) => r.id !== bill.table.id));
      setSelected(null);
      setBill(null);
      setClosePhone("");
    } finally {
      setClosing(false);
    }
  }

  async function print(onlyEater?: string) {
    if (!bill) return;
    const origin = window.location.origin;
    const menuUrl = `${origin}/r/${bill.restaurant.slug}`;
    const qr = await QRCode.toDataURL(menuUrl, { width: 240, margin: 1 });
    const people = onlyEater ? bill.people.filter((p) => p.eater === onlyEater) : bill.people;
    const total = people.reduce((s, p) => s + p.subtotal, 0);
    const html = buildTicketHTML({ bill, people, total, menuUrl, qr, onlyEater });
    const w = window.open("", "_blank", "width=380,height=640");
    if (!w) { alert("Permite las ventanas emergentes para imprimir el ticket."); return; }
    w.document.write(html);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 300);
  }

  const fmt = (n: number) => bill ? formatMoney(n, bill.restaurant.currency) : n;

  return (
    <>
    <div className="mb-3 flex items-center justify-between gap-2 flex-wrap">
      <div className="flex gap-2">
        <button
          onClick={() => setShowQuickSale(true)}
          className="rounded-xl bg-[#E8552A] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#d14a24]"
        >
          🛒 Venta rápida
        </button>
        {canManageCaja && (
          <>
            <button
              onClick={() => setShowApertura(true)}
              className="rounded-xl border border-neutral-200 bg-white px-4 py-2 text-sm font-semibold text-neutral-700 shadow-sm hover:bg-neutral-50"
            >
              📂 Apertura
            </button>
            <button
              onClick={() => setShowCorte(true)}
              className="rounded-xl border border-neutral-200 bg-white px-4 py-2 text-sm font-semibold text-neutral-700 shadow-sm hover:bg-neutral-50"
            >
              🏧 Corte
            </button>
          </>
        )}
      </div>
      <DaySales key={daySalesKey} />
    </div>
    {showQuickSale && (
      <QuickSaleModal
        currency={currency}
        onClose={() => setShowQuickSale(false)}
        onSold={() => setDaySalesKey((k) => k + 1)}
      />
    )}
    {showApertura && (
      <AperturaCajaModal
        currency={currency}
        onClose={() => setShowApertura(false)}
      />
    )}
    {showCorte && (
      <CorteCajaModal
        currency={currency}
        onClose={() => setShowCorte(false)}
      />
    )}
    <PendingOrders restaurantName={restaurantName} />
    <div className="mb-4">
      <FulfillmentPanel restaurantName={restaurantName} slug={slug} />
    </div>
    {/* Floor map */}
    <div className="mb-4">
      <FloorMap
        rows={rows}
        selected={selected}
        onSelect={openTable}
        onSeat={seatTable}
        onFree={freeTable}
        loadingList={loadingList}
      />
    </div>

    {/* Late reservation alerts */}
    {rows.filter((r) => r.status === "reserved" && isReservationLate(r.arrivalTime)).map((r) => (
      <div key={r.id} className="mb-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">
        <span className="font-bold">⚠️ {r.label}</span> — La reserva paso los 10 min de tolerancia ({r.arrivalTime}).
      </div>
    ))}

    {/* Bill detail panel (only when a table is selected) */}
    {selected && (
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        {loadingBill && <p className="text-sm text-neutral-400">Cargando cuenta…</p>}
        {!loadingBill && bill && (
          <>
            {/* Cancel requests from waiters */}
            {(bill.cancelRequests ?? []).filter((r) => r.status === "pending").length > 0 && (
              <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2">
                <p className="text-sm font-bold text-amber-700">⚠️ Solicitudes de cancelación pendientes</p>
                {(bill.cancelRequests ?? []).filter((r) => r.status === "pending").map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-3 rounded-lg bg-white border border-amber-100 px-3 py-2 text-sm">
                    <span className="text-neutral-700">
                      <strong>{r.requestedBy}</strong> solicita cancelar <strong>1× {r.productName}</strong> de {r.forName}
                    </span>
                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={async () => {
                          await fetch("/api/admin/cancel-request", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ sessionId: bill.table.id, requestId: r.id, action: "approve" }),
                          });
                          const res = await fetch(`/api/admin/table-sessions/${bill.table.id}`);
                          if (res.ok) setBill(await res.json());
                        }}
                        className="rounded-lg bg-emerald-500 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-600"
                      >✓ Aprobar</button>
                      <button
                        onClick={async () => {
                          await fetch("/api/admin/cancel-request", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ sessionId: bill.table.id, requestId: r.id, action: "reject" }),
                          });
                          const res = await fetch(`/api/admin/table-sessions/${bill.table.id}`);
                          if (res.ok) setBill(await res.json());
                        }}
                        className="rounded-lg border border-red-200 px-3 py-1 text-xs font-bold text-red-500 hover:bg-red-50"
                      >✕ Rechazar</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold">{bill.table.label}</h2>
                <p className="text-xs text-neutral-400">{bill.table.people} persona{bill.table.people === 1 ? "" : "s"}</p>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="text-xs text-neutral-400">Total de la mesa</p>
                  <p className="text-2xl font-black text-[#E8552A]">{fmt(bill.total)}</p>
                </div>
                <button onClick={() => { setSelected(null); setBill(null); }} className="text-xs text-neutral-400 hover:text-neutral-700">✕ Cerrar</button>
              </div>
            </div>

            {bill.people.length === 0 && <p className="mt-4 text-sm text-neutral-400">Esta mesa aun no tiene consumos.</p>}

            <div className="mt-4 space-y-3">
              {bill.people.map((p) => (
                <div key={p.eater} className="rounded-xl border border-neutral-100 p-3">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-sm font-semibold">{p.eater}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{fmt(p.subtotal)}</span>
                      <button onClick={() => print(p.eater)}
                        className="rounded-lg border border-neutral-200 px-2 py-1 text-xs text-neutral-600 hover:border-[#E8552A] hover:text-[#E8552A]">
                        🖨 Ticket
                      </button>
                    </div>
                  </div>
                  <ul className="space-y-0.5 text-sm text-neutral-600">
                    {p.lines.map((l, i) => (
                      <li key={i} className="flex items-center justify-between gap-2">
                        <span className="min-w-0">
                          {l.qty}× {l.name}
                          {l.modifiers && l.modifiers.length > 0 && (
                            <span className="ml-1 text-xs text-neutral-500">
                              ({l.modifiers.map((m) => m.optionName).join(", ")})
                            </span>
                          )}
                          {l.notes ? <em className="text-neutral-400"> · {l.notes}</em> : null}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span>{fmt(l.unitPrice * l.qty)}</span>
                          <button
                            onClick={async () => {
                              if (!confirm(`¿Cancelar 1× ${l.name}?`)) return;
                              await fetch(`/api/admin/table-sessions/${bill!.table.id}`, {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ productId: (l as BillLine & { productId?: string }).productId, forName: p.eater, qty: 1 }),
                              });
                              const res = await fetch(`/api/admin/table-sessions/${bill!.table.id}`);
                              if (res.ok) setBill(await res.json());
                            }}
                            className="rounded px-1.5 py-0.5 text-xs text-red-400 hover:bg-red-50 hover:text-red-600"
                            title="Cancelar este item"
                          >✕</button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {/* Optional phone for loyalty stamp */}
            <div className="mt-4 rounded-xl border border-dashed border-neutral-200 p-3">
              <label className="mb-1 block text-xs font-semibold text-neutral-500">
                ⭐ Teléfono del cliente (para sellos de fidelización)
                {closePhone && <span className="ml-1 font-normal text-emerald-600">· capturado del pedido</span>}
              </label>
              <input
                type="tel"
                value={closePhone}
                onChange={(e) => setClosePhone(e.target.value)}
                placeholder="Ej: 9511234567"
                className="w-full rounded-xl border border-neutral-200 px-3 py-1.5 text-sm outline-none focus:border-[#E8552A]"
              />
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button onClick={() => print()} disabled={bill.people.length === 0}
                className="rounded-xl bg-[#E8552A] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
                🖨 Imprimir ticket de la mesa
              </button>
              <button onClick={chargeAndFree} disabled={closing}
                className="rounded-xl border border-neutral-200 px-5 py-2.5 text-sm font-semibold text-neutral-600 hover:border-emerald-300 hover:text-emerald-700 disabled:opacity-50">
                {closing ? "..." : "✓ Cobrar y liberar mesa"}
              </button>
            </div>
          </>
        )}
      </div>
    )}
    </>
  );
}

function esc(s: string): string {
  return s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c] as string));
}

function buildTicketHTML(o: {
  bill: Bill; people: BillPerson[]; total: number; menuUrl: string; qr: string; onlyEater?: string;
}): string {
  const { bill, people, total, menuUrl, qr, onlyEater } = o;
  const cur = bill.restaurant.currency;
  const money = (n: number) => formatMoney(n, cur);
  const now = new Date();
  const when = now.toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" });

  const section = people.map((p) => `
    <div class="person">
      ${onlyEater ? "" : `<div class="pname">${esc(p.eater)}</div>`}
      ${p.lines.map((l) => `
        <div class="line"><span>${l.qty}× ${esc(l.name)}</span><span>${money(l.unitPrice * l.qty)}</span></div>
        ${l.notes ? `<div class="note">· ${esc(l.notes)}</div>` : ""}
      `).join("")}
      ${onlyEater ? "" : `<div class="line sub"><span>Subtotal</span><span>${money(p.subtotal)}</span></div>`}
    </div>`).join("");

  return `<!doctype html><html><head><meta charset="utf-8"><title>Ticket ${esc(bill.table.label)}</title>
  <style>
    @page { size: 80mm auto; margin: 0; }
    * { box-sizing: border-box; }
    body { width: 80mm; margin: 0; padding: 6mm 4mm; font-family: "Menlo","Courier New",monospace; color: #000; font-size: 12px; }
    .center { text-align: center; }
    .name { font-size: 15px; font-weight: 700; }
    .muted { color: #333; font-size: 11px; }
    hr { border: none; border-top: 1px dashed #000; margin: 6px 0; }
    .meta { font-size: 11px; }
    .line { display: flex; justify-content: space-between; gap: 8px; margin: 1px 0; }
    .note { font-size: 10px; color: #444; margin-left: 10px; }
    .pname { font-weight: 700; margin-top: 4px; }
    .sub { font-size: 11px; color: #333; }
    .total { display: flex; justify-content: space-between; font-size: 15px; font-weight: 800; margin-top: 4px; }
    .qr { display: block; margin: 6px auto 2px; width: 34mm; height: 34mm; }
    .foot { text-align: center; font-size: 10px; }
  </style></head><body>
    <div class="center name">${esc(bill.restaurant.name)}</div>
    ${bill.restaurant.phone ? `<div class="center muted">Tel. ${esc(bill.restaurant.phone)}</div>` : ""}
    <hr>
    <div class="meta">${esc(bill.table.label)}${onlyEater ? ` · ${esc(onlyEater)}` : ""}</div>
    <div class="meta muted">${when}</div>
    <hr>
    ${section}
    <hr>
    <div class="total"><span>TOTAL</span><span>${money(total)}</span></div>
    <hr>
    <div class="foot">
      <div>Escanea y vuelve a pedir</div>
      <div>para llevar o a domicilio</div>
      <img class="qr" src="${qr}" alt="QR menú">
      <div>${esc(menuUrl)}</div>
      <div style="margin-top:4px">¡Gracias por tu visita!</div>
    </div>
  </body></html>`;
}
