"use client";

import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { formatMoney } from "@/lib/currency";
import type { CurrencyCode } from "@/lib/types";
import PendingOrders from "./PendingOrders";
import FulfillmentPanel from "./FulfillmentPanel";
import DaySales from "./DaySales";
import QuickSaleModal from "./QuickSaleModal";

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
interface BillLine { name: string; qty: number; unitPrice: number; notes?: string; }
interface BillPerson { eater: string; subtotal: number; lines: BillLine[]; }
interface Bill {
  table: { id: string; mesa: string; label: string; partySize: number; people: number; createdAt: string };
  people: BillPerson[];
  total: number;
  restaurant: { name: string; phone: string | null; slug: string; currency: CurrencyCode };
}

export default function CajaView({ restaurantName, slug, currency = "MXN" }: { restaurantName?: string; slug?: string; currency?: import("@/lib/types").CurrencyCode }) {
  const [rows, setRows] = useState<TableRow[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [bill, setBill] = useState<Bill | null>(null);
  const [loadingBill, setLoadingBill] = useState(false);
  const [closing, setClosing] = useState(false);
  const [showQuickSale, setShowQuickSale] = useState(false);
  const [daySalesKey, setDaySalesKey] = useState(0);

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

  async function openTable(id: string) {
    setSelected(id);
    setBill(null);
    setLoadingBill(true);
    try {
      const res = await fetch(`/api/admin/table-sessions/${id}`);
      if (res.ok) setBill(await res.json());
    } finally {
      setLoadingBill(false);
    }
  }

  async function chargeAndFree() {
    if (!bill) return;
    if (!confirm(`¿Cobrar y liberar ${bill.table.label}? El QR quedará libre para el siguiente grupo.`)) return;
    setClosing(true);
    try {
      await fetch("/api/admin/table-sessions", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: bill.table.id }),
      });
      setRows((cur) => cur.filter((r) => r.id !== bill.table.id));
      setSelected(null);
      setBill(null);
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
    <div className="mb-3 flex items-center justify-between gap-2">
      <button
        onClick={() => setShowQuickSale(true)}
        className="rounded-xl bg-[#E8552A] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#d14a24]"
      >
        🛒 Venta rápida
      </button>
      <DaySales key={daySalesKey} />
    </div>
    {showQuickSale && (
      <QuickSaleModal
        currency={currency}
        onClose={() => setShowQuickSale(false)}
        onSold={() => setDaySalesKey((k) => k + 1)}
      />
    )}
    <PendingOrders restaurantName={restaurantName} />
    <div className="mb-4">
      <FulfillmentPanel restaurantName={restaurantName} slug={slug} />
    </div>
    <div className="grid gap-4 md:grid-cols-[18rem_1fr]">
      {/* Table list */}
      <div className="rounded-2xl bg-white p-3 shadow-sm">
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-neutral-700">Mesas ocupadas</h2>
          <button onClick={loadList} className="text-xs text-neutral-400 hover:text-neutral-700" title="Actualizar">↻</button>
        </div>

        {/* Late reservation alert banner */}
        {rows.filter((r) => r.status === "reserved" && isReservationLate(r.arrivalTime)).map((r) => (
          <div key={r.id} className="mb-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">
            <span className="font-bold">⚠️ {r.label}</span> — La reserva pasó los 10 min de tolerancia ({r.arrivalTime}). Puedes liberar la mesa.
          </div>
        ))}

        {loadingList && <p className="p-3 text-sm text-neutral-400">Cargando…</p>}
        {!loadingList && rows.length === 0 && <p className="p-3 text-sm text-neutral-400">No hay mesas ocupadas ahora.</p>}
        <ul className="space-y-1">
          {rows.map((r) => {
            const late = r.status === "reserved" && isReservationLate(r.arrivalTime);
            return (
            <li key={r.id}>
              {r.status === "reserved" ? (
                <div className={`rounded-xl border px-3 py-2 ${late ? "border-red-300 bg-red-50" : "border-amber-200 bg-amber-50"}`}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold">{r.label}</span>
                    {late
                      ? <span className="text-xs font-semibold text-red-700">⏰ Tolerancia vencida</span>
                      : <span className="text-xs text-amber-700">📌 Reservada</span>
                    }
                  </div>
                  <p className={`text-[11px] ${late ? "text-red-600" : "text-neutral-500"}`}>🕒 llega {r.arrivalTime || "—"} · 👥 {r.partySize}</p>
                  <div className="mt-1.5 flex gap-1.5">
                    <button onClick={() => seatTable(r.id)}
                      className="flex-1 rounded-lg bg-emerald-600 px-2 py-1.5 text-xs font-semibold text-white">
                      🍽️ Sentar y enviar a cocina
                    </button>
                    {late && (
                      <button onClick={async () => {
                        if (!confirm(`¿Liberar ${r.label}? La reserva se cancelará por no llegar a tiempo.`)) return;
                        await fetch("/api/admin/table-sessions", {
                          method: "POST", headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ sessionId: r.id }),
                        });
                        loadList();
                      }}
                        className="rounded-lg border border-red-300 bg-white px-2 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100">
                        🗑 Liberar
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <button onClick={() => openTable(r.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm ${
                    selected === r.id ? "bg-[#E8552A] text-white" : "hover:bg-neutral-50"
                  }`}>
                  <span className="font-semibold">{r.label}</span>
                  <span className={`text-xs ${selected === r.id ? "text-white/80" : "text-neutral-400"}`}>
                    {r.people} pers.{r.hasItems ? "" : " · sin pedido"}
                  </span>
                </button>
              )}
            </li>
            );
          })}
        </ul>
      </div>

      {/* Bill detail */}
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        {!selected && <p className="text-sm text-neutral-400">Elige una mesa para ver su cuenta e imprimir el ticket.</p>}
        {selected && loadingBill && <p className="text-sm text-neutral-400">Cargando cuenta…</p>}
        {selected && !loadingBill && bill && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold">{bill.table.label}</h2>
                <p className="text-xs text-neutral-400">{bill.table.people} persona{bill.table.people === 1 ? "" : "s"}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-neutral-400">Total de la mesa</p>
                <p className="text-2xl font-black text-[#E8552A]">{fmt(bill.total)}</p>
              </div>
            </div>

            {bill.people.length === 0 && <p className="mt-4 text-sm text-neutral-400">Esta mesa aún no tiene consumos.</p>}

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
                      <li key={i} className="flex justify-between gap-2">
                        <span>{l.qty}× {l.name}{l.notes ? <em className="text-neutral-400"> · {l.notes}</em> : null}</span>
                        <span className="shrink-0">{fmt(l.unitPrice * l.qty)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <button onClick={() => print()} disabled={bill.people.length === 0}
                className="rounded-xl bg-[#E8552A] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
                🖨 Imprimir ticket de la mesa
              </button>
              <button onClick={chargeAndFree} disabled={closing}
                className="rounded-xl border border-neutral-200 px-5 py-2.5 text-sm font-semibold text-neutral-600 hover:border-emerald-300 hover:text-emerald-700 disabled:opacity-50">
                {closing ? "…" : "✓ Cobrar y liberar mesa"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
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
