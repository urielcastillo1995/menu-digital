"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatMoney } from "@/lib/currency";
import type { Category, CurrencyCode, Product } from "@/lib/types";
import { getSupabaseBrowser } from "@/lib/supabase/client";

const CELL = 72;

interface TableData {
  id: string; label: string; mesa: string; occupied: boolean; room: string;
  posX?: number; posY?: number; shape?: string;
}
interface SessionRow {
  id: string; label: string; mesa: string; partySize: number; status: string;
  people: number; rounds: number; hasItems: boolean;
}
interface CartLine { product: Product; qty: number; forName: string; notes: string; }

function tableColor(occupied: boolean, status?: string): string {
  if (!occupied) return "bg-emerald-500 hover:bg-emerald-600";
  if (status === "reserved") return "bg-amber-400 hover:bg-amber-500";
  return "bg-red-500 hover:bg-red-600";
}

export default function WaiterView({ currency = "MXN" }: { currency?: CurrencyCode }) {
  const [tables, setTables] = useState<TableData[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [rooms, setRooms] = useState<string[]>(["Principal"]);
  const [activeRoom, setActiveRoom] = useState("Principal");
  const [loading, setLoading] = useState(true);

  // Order panel state
  const [selectedMesa, setSelectedMesa] = useState<string | null>(null);
  const [selectedLabel, setSelectedLabel] = useState<string>("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [menuLoading, setMenuLoading] = useState(false);
  const [activeCat, setActiveCat] = useState("all");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [defaultName, setDefaultName] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const [readyToast, setReadyToast] = useState<{ label: string; id: string } | null>(null);

  const [showBill, setShowBill] = useState(false);
  const [bill, setBill] = useState<{ people: { eater: string; subtotal: number; lines: { name: string; qty: number; unitPrice: number }[] }[]; total: number } | null>(null);
  const [billLoading, setBillLoading] = useState(false);
  const [closingMesa, setClosingMesa] = useState(false);
  const [mesaClosed, setMesaClosed] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card" | "transfer">("cash");
  // per-person payments: eater → method
  const [paidMap, setPaidMap] = useState<Record<string, "cash" | "card" | "transfer">>({});
  const [perPersonMethod, setPerPersonMethod] = useState<Record<string, "cash" | "card" | "transfer">>({});
  const [transferInfo, setTransferInfo] = useState<{ bank?: string; clabe?: string; holder?: string } | null>(null);

  const fmt = (n: number) => formatMoney(n, currency);

  async function loadBill(sessionId: string) {
    setBillLoading(true);
    try {
      const res = await fetch(`/api/admin/table-sessions/${sessionId}`);
      if (res.ok) setBill(await res.json());
    } finally {
      setBillLoading(false);
    }
  }

  async function closeMesa() {
    if (!selectedMesa) return;
    const session = sessions.find((s) => s.mesa === selectedMesa);
    if (!session) return;
    setClosingMesa(true);
    await fetch("/api/admin/table-sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: session.id, paymentMethod }),
    });
    setClosingMesa(false);
    setMesaClosed(true);
    setTimeout(async () => {
      setShowBill(false);
      setSelectedMesa(null);
      setBill(null);
      setMesaClosed(false);
      await loadFloor();
    }, 1500);
  }

  const loadFloor = useCallback(async () => {
    const [sessRes, tabRes] = await Promise.all([
      fetch("/api/admin/table-sessions"),
      fetch("/api/admin/tables"),
    ]);
    const sessData = await sessRes.json();
    const tabData = await tabRes.json();
    const ss: SessionRow[] = sessData.sessions ?? [];
    const occupiedSet = new Set(ss.map((s) => s.mesa));
    const rawTables = tabData.tables ?? [];
    const ts: TableData[] = rawTables.map((t: any) => {
      const mesaId = t.label?.match(/\d+/)?.[0] ?? t.code ?? t.id;
      return {
        id: t.id,
        label: t.label,
        mesa: mesaId,
        occupied: occupiedSet.has(mesaId),
        room: t.room ?? "Principal",
        posX: t.posX ?? 0,
        posY: t.posY ?? 0,
        shape: t.shape,
      };
    });
    setTables(ts);
    setSessions(ss);
    const roomSet = [...new Set(ts.map((t) => t.room ?? "Principal"))];
    setRooms(roomSet.length ? roomSet : ["Principal"]);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadFloor();
    const t = setInterval(loadFloor, 20000);
    return () => clearInterval(t);
  }, [loadFloor]);

  // ── Supabase Realtime: notificar cuando un pedido pasa a "ready" ───────────
  useEffect(() => {
    const sb = getSupabaseBrowser();
    if (!sb) return;

    // Pedir permiso de notificaciones del navegador
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }

    const channel = sb
      .channel("orders-ready")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders", filter: "status=eq.ready" },
        (payload) => {
          const order = payload.new as { id: string; table_label?: string; order_code?: string };
          const label = order.table_label ?? order.order_code ?? "Pedido";

          // Toast in-app
          setReadyToast({ label, id: order.id });
          setTimeout(() => setReadyToast(null), 6000);

          // Browser notification
          if (typeof Notification !== "undefined" && Notification.permission === "granted") {
            new Notification("🍽️ Pedido listo para entregar", {
              body: `${label} está listo. ¡Llévalo a la mesa!`,
              icon: "/icon-192.png",
            });
          }

          // Recargar el piso para reflejar cambio
          loadFloor();
        }
      )
      .subscribe();

    return () => { sb.removeChannel(channel); };
  }, [loadFloor]);

  useEffect(() => {
    if (!selectedMesa) return;
    setMenuLoading(true);
    Promise.all([
      fetch("/api/admin/menu-items").then((r) => r.json()),
      fetch("/api/admin/restaurant").then((r) => r.json()).catch(() => null),
    ]).then(([menu, rest]) => {
      setCategories(menu.categories ?? []);
      setProducts((menu.products ?? []).filter((p: Product) => p.available !== false));
      if (rest?.brand?.transfer) setTransferInfo(rest.brand.transfer);
    }).finally(() => setMenuLoading(false));
    setTimeout(() => searchRef.current?.focus(), 150);
  }, [selectedMesa]);

  const sessionByMesa = new Map<string, SessionRow>();
  for (const s of sessions) sessionByMesa.set(s.mesa, s);

  const roomTables = tables.filter((t) => (t.room ?? "Principal") === activeRoom);
  const maxCol = roomTables.length ? Math.max(...roomTables.map((t) => t.posX ?? 0)) : 1;
  const maxRow = roomTables.length ? Math.max(...roomTables.map((t) => t.posY ?? 0)) : 1;
  const canvasCols = Math.max(maxCol + 2, 3);
  const canvasRows = Math.max(maxRow + 2, 2);

  function openTable(t: TableData) {
    setSelectedMesa(t.mesa);
    setSelectedLabel(t.label);
    setCart([]);
    setSearch("");
    setActiveCat("all");
    setSent(false);
  }

  const filtered = products.filter((p) => {
    const matchCat = activeCat === "all" || p.categoryId === activeCat;
    const q = search.toLowerCase();
    const matchSearch = !q || (p.name.es ?? "").toLowerCase().includes(q) || (p.name.en ?? "").toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  function addToCart(p: Product) {
    setCart((cur) => {
      const existing = cur.find((l) => l.product.id === p.id && l.forName === defaultName && l.notes === "");
      if (existing) return cur.map((l) => l === existing ? { ...l, qty: l.qty + 1 } : l);
      return [...cur, { product: p, qty: 1, forName: defaultName, notes: "" }];
    });
  }

  function changeQty(idx: number, delta: number) {
    setCart((cur) => {
      const next = cur.map((l, i) => i === idx ? { ...l, qty: l.qty + delta } : l);
      return next.filter((l) => l.qty > 0);
    });
  }

  const total = cart.reduce((s, l) => s + l.product.price * l.qty, 0);

  async function sendOrder() {
    if (!selectedMesa || cart.length === 0) return;
    setSending(true);
    try {
      const items = cart.map((l) => ({
        productId: l.product.id,
        name: l.product.name.es ?? l.product.name.en ?? "",
        qty: l.qty,
        unitPrice: l.product.price,
        forName: l.forName || undefined,
        notes: l.notes || undefined,
      }));
      await fetch("/api/admin/waiter-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mesa: selectedMesa, items }),
      });
      setSent(true);
      setCart([]);
      await loadFloor();
      setTimeout(() => {
        setSelectedMesa(null);
        setSent(false);
      }, 1500);
    } finally {
      setSending(false);
    }
  }

  // Floor map view
  if (!selectedMesa) {
    return (
      <div className="flex flex-col gap-4">
        {/* Toast notificación pedido listo */}
        {readyToast && (
          <div className="fixed top-4 left-1/2 z-50 -translate-x-1/2 animate-bounce-in flex items-center gap-3 rounded-2xl bg-emerald-500 px-5 py-3 shadow-xl text-white">
            <span className="text-2xl">🍽️</span>
            <div>
              <p className="font-bold text-sm">¡Pedido listo para entregar!</p>
              <p className="text-xs opacity-90">{readyToast.label} — llévalo a la mesa</p>
            </div>
            <button onClick={() => setReadyToast(null)} className="ml-2 text-white/70 hover:text-white text-lg leading-none">×</button>
          </div>
        )}
        <div>
          <h1 className="text-xl font-black">Tomar pedido</h1>
          <p className="text-sm text-neutral-500">Toca una mesa para agregar platillos y enviarlos a cocina.</p>
        </div>

        <div className="rounded-2xl bg-white shadow-sm overflow-hidden">
          {/* Legend */}
          <div className="flex items-center gap-4 border-b px-4 py-2 text-xs text-neutral-500">
            <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded bg-emerald-500"></span>Libre</span>
            <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded bg-red-500"></span>Ocupada</span>
            <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded bg-amber-400"></span>Reservada</span>
          </div>

          {/* Room tabs */}
          {rooms.length > 1 && (
            <div className="flex gap-1 overflow-x-auto border-b px-3 py-2">
              {rooms.map((r) => {
                const count = tables.filter((t) => (t.room ?? "Principal") === r && sessionByMesa.has(t.mesa)).length;
                return (
                  <button key={r} onClick={() => setActiveRoom(r)}
                    className={`relative shrink-0 rounded-full px-4 py-1 text-xs font-semibold transition-colors ${activeRoom === r ? "bg-[#E8552A] text-white" : "bg-neutral-100 text-neutral-500 hover:bg-neutral-200"}`}>
                    {r}
                    {count > 0 && (
                      <span className={`absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold ${activeRoom === r ? "bg-white text-[#E8552A]" : "bg-[#E8552A] text-white"}`}>{count}</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Canvas */}
          <div className="overflow-auto p-3">
            {loading ? (
              <div className="flex h-40 items-center justify-center text-sm text-neutral-400">Cargando mesas…</div>
            ) : (
              <div className="relative bg-neutral-50 rounded-xl" style={{ width: canvasCols * CELL, height: canvasRows * CELL }}>
                {roomTables.map((t) => {
                  const session = sessionByMesa.get(t.mesa);
                  const w = t.shape === "rectangle" ? Math.round(CELL * 1.75) - 8 : CELL - 10;
                  const h = CELL - 10;
                  return (
                    <button
                      key={t.id}
                      onClick={() => openTable(t)}
                      style={{ position: "absolute", left: (t.posX ?? 0) * CELL + 4, top: (t.posY ?? 0) * CELL + 4, width: w, height: h }}
                      className={`flex flex-col items-center justify-center rounded-xl text-white font-bold text-sm shadow transition-transform active:scale-95 ${tableColor(t.occupied, session?.status)}`}
                    >
                      <span>{t.label}</span>
                      {session && <span className="text-[9px] font-normal opacity-80">{session.people}p · R{session.rounds}</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Order panel
  return (
    <div className="flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={() => setSelectedMesa(null)} className="rounded-xl border border-neutral-200 px-3 py-1.5 text-sm text-neutral-600 hover:bg-white">
          ← Mesas
        </button>
        <div>
          <h2 className="text-lg font-black">{selectedLabel}</h2>
          {sessionByMesa.has(selectedMesa) && (
            <p className="text-xs text-neutral-500">Mesa activa · {sessionByMesa.get(selectedMesa)!.rounds} ronda(s) enviadas</p>
          )}
        </div>
        {sessionByMesa.has(selectedMesa) && (
          <button
            onClick={async () => {
              const session = sessions.find((s) => s.mesa === selectedMesa);
              if (session) {
                setShowBill(true);
                setBill(null);
                await loadBill(session.id);
              }
            }}
            className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-emerald-600"
          >
            💵 Cobrar mesa
          </button>
        )}
      </div>

      {/* Bill modal */}
      {showBill && (() => {
        const METHODS = [
          { value: "cash" as const, label: "💵 Efectivo" },
          { value: "card" as const, label: "💳 Tarjeta" },
          { value: "transfer" as const, label: "📲 Transferencia" },
        ];
        const allPaid = bill ? bill.people.every((p) => paidMap[p.eater]) : false;
        const splitMode = bill && bill.people.length > 1;

        const TransferBlock = ({ method }: { method?: string }) =>
          method === "transfer" ? (
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 space-y-1 mt-2">
              <p className="text-xs font-bold uppercase tracking-widest text-blue-700">📲 Transferencia</p>
              {transferInfo?.bank && <div className="flex justify-between text-xs"><span className="text-blue-600">Banco</span><span className="font-semibold text-blue-900">{transferInfo.bank}</span></div>}
              {transferInfo?.holder && <div className="flex justify-between text-xs"><span className="text-blue-600">Titular</span><span className="font-semibold text-blue-900">{transferInfo.holder}</span></div>}
              {transferInfo?.clabe && (
                <div className="flex justify-between items-center text-xs">
                  <span className="text-blue-600">CLABE</span>
                  <button onClick={() => navigator.clipboard?.writeText(transferInfo!.clabe!)} className="font-mono font-bold text-blue-900 active:scale-95">{transferInfo.clabe} 📋</button>
                </div>
              )}
              {!transferInfo?.clabe && !transferInfo?.bank && <p className="text-xs text-blue-600">Configura datos en <strong>Marca → Pagos</strong>.</p>}
            </div>
          ) : null;

        return (
          <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4">
            <div className="my-4 w-full max-w-md rounded-2xl bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
                <h2 className="font-bold text-neutral-800">🧾 Cuenta — {selectedLabel}</h2>
                <button onClick={() => { setShowBill(false); setPaidMap({}); setPerPersonMethod({}); }} className="text-neutral-400 hover:text-neutral-700">✕</button>
              </div>
              <div className="p-5 space-y-4">
                {billLoading && <p className="text-sm text-neutral-400 text-center py-6">Cargando cuenta…</p>}

                {!billLoading && bill && (
                  <>
                    {bill.people.length === 0 && (
                      <p className="text-sm text-neutral-400 text-center py-4">Esta mesa no tiene consumos registrados.</p>
                    )}

                    {/* Por persona */}
                    {bill.people.length > 0 && bill.people.map((p) => {
                      const paid = !!paidMap[p.eater];
                      const pMethod = perPersonMethod[p.eater] ?? "cash";
                      return (
                        <div key={p.eater} className={`rounded-xl border p-3 transition-all ${paid ? "border-emerald-200 bg-emerald-50" : "border-neutral-100"}`}>
                          <div className="flex justify-between mb-1">
                            <span className="text-sm font-semibold">{paid ? "✅ " : ""}{p.eater}</span>
                            <span className={`text-sm font-bold ${paid ? "text-emerald-600" : "text-[#E8552A]"}`}>{fmt(p.subtotal)}</span>
                          </div>
                          <ul className="space-y-0.5 mb-2">
                            {p.lines.map((l, i) => (
                              <li key={i} className="flex items-center justify-between text-xs text-neutral-500 gap-1">
                                <span>{l.qty}× {l.name}</span>
                                <div className="flex items-center gap-1 shrink-0">
                                  <span>{fmt(l.unitPrice * l.qty)}</span>
                                  {!mesaClosed && !paid && (
                                    <button
                                      onClick={async () => {
                                        if (!confirm(`¿Solicitar cancelar 1× ${l.name}? Caja debe aprobar.`)) return;
                                        await fetch("/api/admin/cancel-request", {
                                          method: "POST",
                                          headers: { "Content-Type": "application/json" },
                                          body: JSON.stringify({ sessionId: sessions.find((s) => s.mesa === selectedMesa)?.id, productId: (l as { productId?: string }).productId, productName: l.name, forName: p.eater, qty: 1 }),
                                        });
                                        alert("Solicitud enviada. Espera aprobación de caja.");
                                      }}
                                      className="rounded px-1 py-0.5 text-red-400 hover:bg-red-50 hover:text-red-600"
                                      title="Solicitar cancelación"
                                    >✕</button>
                                  )}
                                </div>
                              </li>
                            ))}
                          </ul>
                          {/* Cobro por persona (solo en modo split, no cerrado) */}
                          {splitMode && !mesaClosed && !paid && (
                            <div className="mt-2 space-y-2">
                              <div className="grid grid-cols-3 gap-1">
                                {METHODS.map((m) => (
                                  <button key={m.value}
                                    onClick={() => setPerPersonMethod((prev) => ({ ...prev, [p.eater]: m.value }))}
                                    className={`rounded-lg border py-1.5 text-xs font-semibold transition ${pMethod === m.value ? "border-[#E8552A] bg-orange-50 text-[#E8552A]" : "border-neutral-200 text-neutral-500"}`}>
                                    {m.label}
                                  </button>
                                ))}
                              </div>
                              <TransferBlock method={pMethod} />
                              <button
                                onClick={() => setPaidMap((prev) => ({ ...prev, [p.eater]: pMethod }))}
                                className="w-full rounded-xl bg-emerald-500 py-2 text-xs font-bold text-white active:scale-95">
                                ✓ Cobrar a {p.eater}
                              </button>
                            </div>
                          )}
                          {splitMode && paid && (
                            <p className="text-xs text-emerald-600 mt-1">Pagado con {paidMap[p.eater] === "cash" ? "efectivo" : paidMap[p.eater] === "card" ? "tarjeta" : "transferencia"}</p>
                          )}
                        </div>
                      );
                    })}

                    {/* Total */}
                    <div className="rounded-xl bg-neutral-50 p-4 flex justify-between items-center">
                      <span className="font-bold text-neutral-800">Total</span>
                      <span className="text-2xl font-black text-[#E8552A]">{fmt(bill.total)}</span>
                    </div>

                    {/* Modo cobro único (1 persona o todos cobrados en split) */}
                    {!mesaClosed && (!splitMode || allPaid) && (
                      <div className="space-y-3">
                        {!splitMode && (
                          <>
                            <div>
                              <p className="text-xs font-semibold text-neutral-500 mb-2 uppercase tracking-wide">Método de pago</p>
                              <div className="grid grid-cols-3 gap-2">
                                {METHODS.map((m) => (
                                  <button key={m.value} onClick={() => setPaymentMethod(m.value)}
                                    className={`rounded-xl border py-2 text-xs font-semibold transition ${paymentMethod === m.value ? "border-[#E8552A] bg-orange-50 text-[#E8552A]" : "border-neutral-200 text-neutral-600"}`}>
                                    {m.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <TransferBlock method={paymentMethod} />
                          </>
                        )}
                        {splitMode && allPaid && (
                          <p className="text-sm text-emerald-700 font-semibold text-center">✅ Todos los comensales han pagado</p>
                        )}
                        <button onClick={closeMesa} disabled={closingMesa}
                          className="w-full rounded-xl bg-[#E8552A] py-3 text-sm font-bold text-white disabled:opacity-60">
                          {closingMesa ? "Cerrando mesa…" : "✓ Cobrado — Cerrar mesa"}
                        </button>
                      </div>
                    )}

                    {mesaClosed && (
                      <div className="rounded-xl bg-emerald-50 p-4 text-center text-sm font-semibold text-emerald-700">
                        ✅ Mesa cerrada correctamente
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      <div className="flex flex-col gap-3 lg:flex-row">
        {/* Left: menu picker */}
        <div className="flex-1 rounded-2xl bg-white p-3 shadow-sm">
          <div className="mb-2 flex gap-2">
            <input
              ref={searchRef}
              type="search"
              placeholder="Buscar platillo…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 rounded-xl border border-neutral-200 px-3 py-1.5 text-sm outline-none focus:border-[#E8552A]"
            />
            <input
              type="text"
              placeholder="Para quién (opcional)"
              value={defaultName}
              onChange={(e) => setDefaultName(e.target.value)}
              className="w-36 rounded-xl border border-neutral-200 px-3 py-1.5 text-sm outline-none focus:border-[#E8552A]"
            />
          </div>

          {/* Category tabs */}
          <div className="mb-2 flex gap-1 overflow-x-auto pb-1">
            <button onClick={() => setActiveCat("all")}
              className={`shrink-0 rounded-full px-3 py-0.5 text-xs font-semibold ${activeCat === "all" ? "bg-[#E8552A] text-white" : "bg-neutral-100 text-neutral-500"}`}>
              Todo
            </button>
            {categories.map((c) => (
              <button key={c.id} onClick={() => setActiveCat(c.id)}
                className={`shrink-0 rounded-full px-3 py-0.5 text-xs font-semibold ${activeCat === c.id ? "bg-[#E8552A] text-white" : "bg-neutral-100 text-neutral-500"}`}>
                {c.name.es ?? c.name.en}
              </button>
            ))}
          </div>

          {/* Products grid */}
          {menuLoading ? (
            <div className="flex h-40 items-center justify-center text-sm text-neutral-400">Cargando menú…</div>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {filtered.map((p) => (
                <button key={p.id} onClick={() => addToCart(p)}
                  className="flex flex-col rounded-xl border border-neutral-100 bg-neutral-50 p-2.5 text-left transition hover:border-[#E8552A] hover:bg-orange-50 active:scale-95">
                  <span className="text-sm font-semibold leading-tight">{p.name.es ?? p.name.en}</span>
                  <span className="mt-1 text-xs font-bold text-[#E8552A]">{fmt(p.price)}</span>
                </button>
              ))}
              {filtered.length === 0 && (
                <p className="col-span-3 py-8 text-center text-sm text-neutral-400">Sin resultados</p>
              )}
            </div>
          )}
        </div>

        {/* Right: cart */}
        <div className="w-full lg:w-72 rounded-2xl bg-white p-3 shadow-sm flex flex-col">
          <p className="mb-2 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Pedido a cocina</p>

          {cart.length === 0 ? (
            <div className="flex flex-1 items-center justify-center py-10 text-sm text-neutral-400">
              Toca un platillo para agregarlo
            </div>
          ) : (
            <ul className="flex-1 space-y-2 overflow-y-auto">
              {cart.map((l, i) => (
                <li key={i} className="flex items-start gap-2 rounded-xl bg-neutral-50 p-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">{l.product.name.es ?? l.product.name.en}</p>
                    {l.forName && <p className="text-xs text-neutral-400">Para: {l.forName}</p>}
                    <input
                      type="text"
                      placeholder="Nota (sin cebolla…)"
                      value={l.notes}
                      onChange={(e) => setCart((cur) => cur.map((x, xi) => xi === i ? { ...x, notes: e.target.value } : x))}
                      className="mt-0.5 w-full rounded-lg border border-neutral-200 px-2 py-0.5 text-xs outline-none focus:border-[#E8552A]"
                    />
                  </div>
                  <div className="flex flex-col items-center gap-1 shrink-0">
                    <button onClick={() => changeQty(i, 1)} className="flex h-6 w-6 items-center justify-center rounded-full bg-neutral-200 text-sm font-bold hover:bg-neutral-300">+</button>
                    <span className="text-sm font-bold">{l.qty}</span>
                    <button onClick={() => changeQty(i, -1)} className="flex h-6 w-6 items-center justify-center rounded-full bg-neutral-200 text-sm font-bold hover:bg-neutral-300">−</button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {cart.length > 0 && (
            <div className="mt-3 border-t pt-3">
              <div className="mb-2 flex justify-between text-sm font-semibold">
                <span>Total estimado</span>
                <span>{fmt(total)}</span>
              </div>
              <button
                onClick={sendOrder}
                disabled={sending || sent}
                className="w-full rounded-xl bg-[#E8552A] py-2.5 text-sm font-bold text-white disabled:opacity-60"
              >
                {sent ? "✓ Enviado a cocina" : sending ? "Enviando…" : "🍳 Enviar a cocina"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

