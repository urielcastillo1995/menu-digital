"use client";

import { useCallback, useEffect, useState } from "react";
import type { LoyaltyConfig, LoyaltyCustomer, LoyaltyEvent, Product } from "@/lib/types";

// ── Stamp card visual ────────────────────────────────────────────────────────

function StampCard({ stamps, required }: { stamps: number; required: number }) {
  return (
    <div className="rounded-2xl bg-gradient-to-br from-[#E8552A] to-[#c94320] p-4 text-white shadow-md">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-sm font-bold opacity-90">Tarjeta de sellos</span>
        <span className="text-xs opacity-70">{stamps}/{required} sellos</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: required }).map((_, i) => (
          <div
            key={i}
            className={`flex h-9 w-9 items-center justify-center rounded-full text-lg transition-all ${
              i < stamps
                ? "bg-white text-[#E8552A] shadow"
                : "border-2 border-white/40 text-white/30"
            }`}
          >
            {i < stamps ? "★" : "☆"}
          </div>
        ))}
      </div>
      {stamps >= required && (
        <div className="mt-3 rounded-xl bg-white/20 px-3 py-1.5 text-center text-sm font-bold">
          🎁 Premio disponible para canjear
        </div>
      )}
    </div>
  );
}

// ── Customer detail panel ────────────────────────────────────────────────────

function CustomerDetail({
  customer,
  config,
  onClose,
  onUpdated,
}: {
  customer: LoyaltyCustomer;
  config: LoyaltyConfig;
  onClose: () => void;
  onUpdated: (c: LoyaltyCustomer) => void;
}) {
  const [events, setEvents] = useState<LoyaltyEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [current, setCurrent] = useState(customer);
  const [adjustDelta, setAdjustDelta] = useState(1);
  const [adjustReason, setAdjustReason] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`/api/admin/loyalty/customers?id=${customer.id}`)
      .then((r) => r.json())
      .then((d) => { setEvents(d.events ?? []); setLoading(false); });
  }, [customer.id]);

  async function adjust() {
    if (!adjustReason.trim()) return;
    setSaving(true);
    const res = await fetch("/api/admin/loyalty/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "adjust", customerId: current.id, delta: adjustDelta, reason: adjustReason }),
    });
    const data = await res.json();
    if (data.customer) {
      setCurrent(data.customer);
      onUpdated(data.customer);
      setAdjustReason("");
      // Reload events
      fetch(`/api/admin/loyalty/customers?id=${current.id}`)
        .then((r) => r.json())
        .then((d) => setEvents(d.events ?? []));
    }
    setSaving(false);
  }

  async function redeem() {
    if (!confirm(`Canjear premio para ${current.phone}? Esto restara ${config.stampsRequired} sellos.`)) return;
    setSaving(true);
    const res = await fetch("/api/admin/loyalty/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "redeem", customerId: current.id }),
    });
    const data = await res.json();
    if (data.customer) {
      setCurrent(data.customer);
      onUpdated(data.customer);
      fetch(`/api/admin/loyalty/customers?id=${current.id}`)
        .then((r) => r.json())
        .then((d) => setEvents(d.events ?? []));
    }
    setSaving(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/40 p-4 pt-12">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b p-4">
          <div>
            <h2 className="font-bold">{current.name ?? current.phone}</h2>
            {current.name && <p className="text-xs text-neutral-400">{current.phone}</p>}
          </div>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-700">✕</button>
        </div>

        <div className="p-4 space-y-4">
          {/* Stamp card */}
          <StampCard stamps={current.stamps} required={config.stampsRequired} />

          {/* Stats row */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-neutral-50 p-2">
              <p className="text-xl font-black text-[#E8552A]">{current.stamps}</p>
              <p className="text-xs text-neutral-500">Sellos actuales</p>
            </div>
            <div className="rounded-xl bg-neutral-50 p-2">
              <p className="text-xl font-black">{current.totalEarned}</p>
              <p className="text-xs text-neutral-500">Total ganados</p>
            </div>
            <div className="rounded-xl bg-neutral-50 p-2">
              <p className="text-xl font-black">{current.redeemedCount}</p>
              <p className="text-xs text-neutral-500">Canjes</p>
            </div>
          </div>

          {/* Redeem button */}
          {current.stamps >= config.stampsRequired && (
            <button onClick={redeem} disabled={saving} className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white disabled:opacity-50">
              🎁 Canjear premio: {config.rewardDescription}
            </button>
          )}

          {/* Manual adjustment */}
          <div className="rounded-xl border p-3">
            <p className="mb-2 text-sm font-semibold">Ajuste manual de sellos</p>
            <div className="flex gap-2">
              <select value={adjustDelta} onChange={(e) => setAdjustDelta(Number(e.target.value))} className="rounded-xl border border-neutral-200 px-3 py-1.5 text-sm outline-none">
                {[-5,-4,-3,-2,-1,1,2,3,4,5].map((v) => (
                  <option key={v} value={v}>{v > 0 ? `+${v}` : v} sello{Math.abs(v) !== 1 ? "s" : ""}</option>
                ))}
              </select>
              <input
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="Motivo (requerido)"
                className="flex-1 rounded-xl border border-neutral-200 px-3 py-1.5 text-sm outline-none focus:border-[#E8552A]"
              />
              <button onClick={adjust} disabled={saving || !adjustReason.trim()} className="rounded-xl bg-[#E8552A] px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50">
                {saving ? "..." : "Aplicar"}
              </button>
            </div>
          </div>

          {/* Event history */}
          <div>
            <p className="mb-2 text-sm font-semibold">Historial</p>
            {loading && <p className="text-sm text-neutral-400">Cargando...</p>}
            <ul className="space-y-1 max-h-56 overflow-y-auto">
              {events.map((ev) => (
                <li key={ev.id} className="flex items-center justify-between rounded-xl bg-neutral-50 px-3 py-2 text-xs">
                  <div>
                    <span className={`font-bold ${ev.delta > 0 ? "text-emerald-600" : "text-red-600"}`}>
                      {ev.delta > 0 ? `+${ev.delta}` : ev.delta} sello{Math.abs(ev.delta) !== 1 ? "s" : ""}
                    </span>
                    {ev.reason && <span className="ml-1 text-neutral-500">· {ev.reason}</span>}
                    {ev.orderId && <span className="ml-1 text-neutral-400">· #{ev.orderId.slice(-6).toUpperCase()}</span>}
                  </div>
                  <span className="text-neutral-400">
                    {new Date(ev.createdAt).toLocaleDateString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </span>
                </li>
              ))}
              {!loading && events.length === 0 && <p className="text-xs text-neutral-400">Sin eventos aun.</p>}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main view ─────────────────────────────────────────────────────────────────

export default function LoyaltyView() {
  const [tab, setTab] = useState<"programa" | "clientes">("programa");
  const [config, setConfig] = useState<LoyaltyConfig | null>(null);
  const [customers, setCustomers] = useState<LoyaltyCustomer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<LoyaltyCustomer | null>(null);

  // Config form state
  const [active, setActive] = useState(true);
  const [stampsRequired, setStampsRequired] = useState(8);
  const [minPurchase, setMinPurchase] = useState(100);
  const [rewardDescription, setRewardDescription] = useState("Producto gratis");
  const [rewardProductId, setRewardProductId] = useState<string>("");
  const [rewardType, setRewardType] = useState<"product" | "fixed" | "percent">("product");
  const [rewardValue, setRewardValue] = useState(0);
  const [rewardAppliesTo, setRewardAppliesTo] = useState<"cart" | "product">("cart");

  const load = useCallback(async () => {
    const [configRes, custRes, menuRes] = await Promise.all([
      fetch("/api/admin/loyalty").then((r) => r.json()),
      fetch("/api/admin/loyalty/customers").then((r) => r.json()),
      fetch("/api/admin/menu-items").then((r) => r.json()),
    ]);
    if (configRes.config) {
      setConfig(configRes.config);
      setActive(configRes.config.active);
      setStampsRequired(configRes.config.stampsRequired);
      setMinPurchase(configRes.config.minPurchase);
      setRewardDescription(configRes.config.rewardDescription);
      setRewardProductId(configRes.config.rewardProductId ?? "");
      setRewardType(configRes.config.rewardType ?? "product");
      setRewardValue(configRes.config.rewardValue ?? 0);
      setRewardAppliesTo(configRes.config.rewardAppliesTo ?? "cart");
    }
    setCustomers(custRes.customers ?? []);
    setProducts((menuRes.products ?? []).filter((p: Product) => p.available !== false));
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  function handleProductSelect(productId: string) {
    setRewardProductId(productId);
    if (productId) {
      const p = products.find((x) => x.id === productId);
      if (p) setRewardDescription((p.name.es ?? Object.values(p.name)[0] ?? "") + " gratis");
    }
  }

  async function saveConfig() {
    setSaving(true);
    const res = await fetch("/api/admin/loyalty", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active, stampsRequired, minPurchase, rewardDescription, rewardProductId: rewardProductId || null, rewardType, rewardValue, rewardAppliesTo }),
    });
    const data = await res.json();
    if (data.config) setConfig(data.config);
    setSaving(false);
  }

  const filtered = customers.filter((c) =>
    !search || c.phone.includes(search) || (c.name ?? "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      {/* Tabs */}
      <div className="mb-4 flex gap-2">
        {(["programa", "clientes"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-full px-5 py-1.5 text-sm font-semibold transition-colors ${tab === t ? "bg-[#E8552A] text-white" : "bg-neutral-100 text-neutral-500 hover:bg-neutral-200"}`}
          >
            {t === "programa" ? "Programa" : `Clientes (${customers.length})`}
          </button>
        ))}
      </div>

      {loading && <p className="text-sm text-neutral-400">Cargando...</p>}

      {/* ── Programa tab ── */}
      {!loading && tab === "programa" && (
        <div className="grid gap-4 md:grid-cols-2">
          {/* Config form */}
          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <h2 className="mb-4 font-bold">Configuracion del programa</h2>
            <div className="space-y-4">
              <label className="flex items-center gap-3">
                <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-[#E8552A]" />
                <span className="text-sm font-semibold">Programa activo</span>
              </label>

              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-500">Sellos para ganar el premio</label>
                <input type="number" min={2} max={30} value={stampsRequired} onChange={(e) => setStampsRequired(Number(e.target.value))}
                  onFocus={(e) => { const t = e.target; setTimeout(() => t.select(), 0); }}
                  className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-[#E8552A]" />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-500">Compra minima para ganar un sello ($)</label>
                <input type="number" min={0} value={minPurchase} onChange={(e) => setMinPurchase(Number(e.target.value))}
                  onFocus={(e) => { const t = e.target; setTimeout(() => t.select(), 0); }}
                  className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-[#E8552A]" />
                <p className="mt-0.5 text-xs text-neutral-400">Pedidos menores a este monto no ganan sello.</p>
              </div>

              {/* Reward type */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-500">Tipo de premio</label>
                <div className="grid grid-cols-3 gap-1">
                  {([
                    { value: "product", label: "🎁 Producto gratis" },
                    { value: "fixed",   label: "💵 Descuento fijo" },
                    { value: "percent", label: "% Porcentaje" },
                  ] as const).map((o) => (
                    <button
                      key={o.value}
                      type="button"
                      onClick={() => setRewardType(o.value)}
                      className={`rounded-xl py-2 text-xs font-semibold transition-colors ${rewardType === o.value ? "bg-[#E8552A] text-white" : "border border-neutral-200 text-neutral-600 hover:bg-neutral-50"}`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Discount value (only for fixed/percent) */}
              {rewardType !== "product" && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-neutral-500">
                    {rewardType === "fixed" ? "Monto del descuento ($)" : "Porcentaje de descuento (%)"}
                  </label>
                  <input
                    type="number" min={0} max={rewardType === "percent" ? 100 : undefined}
                    value={rewardValue}
                    onChange={(e) => setRewardValue(Number(e.target.value))}
                    onFocus={(e) => { const t = e.target; setTimeout(() => t.select(), 0); }}
                    className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-[#E8552A]"
                  />
                  <div className="mt-1.5 flex gap-1">
                    <span className="text-xs text-neutral-400">Aplica al:</span>
                    {(["cart","product"] as const).map((v) => (
                      <button
                        key={v} type="button"
                        onClick={() => setRewardAppliesTo(v)}
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${rewardAppliesTo === v ? "bg-[#E8552A] text-white" : "border border-neutral-200 text-neutral-500"}`}
                      >
                        {v === "cart" ? "Carrito completo" : "Un producto"}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-500">Producto del premio</label>
                <select
                  value={rewardProductId}
                  onChange={(e) => handleProductSelect(e.target.value)}
                  className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-[#E8552A]"
                >
                  <option value="">— Descripcion libre (sin producto especifico) —</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name.es ?? Object.values(p.name)[0] ?? p.id}
                    </option>
                  ))}
                </select>
                <p className="mt-0.5 text-xs text-neutral-400">
                  {rewardProductId ? "Producto especifico del menu seleccionado." : "O escribe una descripcion manual abajo."}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-500">Descripcion del premio</label>
                <input value={rewardDescription} onChange={(e) => setRewardDescription(e.target.value)}
                  placeholder="Ej: Helado gratis, Postre a elegir..."
                  className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-[#E8552A]" />
                <p className="mt-0.5 text-xs text-neutral-400">Este texto lo ven el cliente y el staff al canjear.</p>
              </div>

              <button onClick={saveConfig} disabled={saving} className="w-full rounded-xl bg-[#E8552A] py-2.5 text-sm font-bold text-white disabled:opacity-50">
                {saving ? "Guardando..." : "Guardar configuracion"}
              </button>
            </div>
          </div>

          {/* Preview card */}
          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <h2 className="mb-4 font-bold">Vista previa de la tarjeta</h2>
            <StampCard stamps={Math.min(3, stampsRequired)} required={stampsRequired} />
            <div className="mt-3 rounded-xl bg-neutral-50 p-3 text-xs text-neutral-600">
              <p><strong>Premio:</strong> {rewardDescription || "—"}
                {rewardType === "fixed" && rewardValue > 0 && <span className="ml-1 rounded bg-blue-100 px-1 text-blue-700">${rewardValue} dto. en {rewardAppliesTo === "cart" ? "carrito" : "producto"}</span>}
                {rewardType === "percent" && rewardValue > 0 && <span className="ml-1 rounded bg-blue-100 px-1 text-blue-700">{rewardValue}% dto. en {rewardAppliesTo === "cart" ? "carrito" : "producto"}</span>}
                {rewardType === "product" && rewardProductId && products.find((p) => p.id === rewardProductId) && <span className="ml-1 rounded bg-emerald-100 px-1 text-emerald-700">producto del menu</span>}
              </p>
              <p><strong>Compra minima:</strong> ${minPurchase} por sello</p>
              <p className="mt-1 text-neutral-400">Los clientes ven su tarjeta en: <code className="rounded bg-neutral-200 px-1">/r/[slug]/sellos</code></p>
            </div>
          </div>
        </div>
      )}

      {/* ── Clientes tab ── */}
      {!loading && tab === "clientes" && (
        <div>
          <div className="mb-3 flex items-center gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por telefono o nombre..."
              className="flex-1 rounded-xl border border-neutral-200 px-4 py-2 text-sm outline-none focus:border-[#E8552A]"
            />
          </div>

          {filtered.length === 0 && <p className="p-4 text-sm text-neutral-400">{search ? "No hay resultados." : "Aun no hay clientes registrados. Los sellos se crean automaticamente al entregar pedidos con telefono."}</p>}

          <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((c) => {
              const required = config?.stampsRequired ?? 8;
              const pct = Math.min(100, (c.stamps / required) * 100);
              const hasReward = c.stamps >= required;
              return (
                <button
                  key={c.id}
                  onClick={() => setSelectedCustomer(c)}
                  className="rounded-2xl bg-white p-4 text-left shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <div>
                      <p className="font-semibold">{c.name ?? c.phone}</p>
                      {c.name && <p className="text-xs text-neutral-400">{c.phone}</p>}
                    </div>
                    {hasReward && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-700">Premio listo</span>}
                  </div>
                  {/* Mini progress bar */}
                  <div className="mb-1 h-2 rounded-full bg-neutral-100">
                    <div className="h-2 rounded-full bg-[#E8552A] transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex justify-between text-xs text-neutral-400">
                    <span>{c.stamps}/{required} sellos</span>
                    <span>{c.totalEarned} totales · {c.redeemedCount} canjes</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Customer detail modal */}
      {selectedCustomer && config && (
        <CustomerDetail
          customer={selectedCustomer}
          config={config}
          onClose={() => setSelectedCustomer(null)}
          onUpdated={(updated) => {
            setCustomers((cur) => cur.map((c) => c.id === updated.id ? updated : c));
            setSelectedCustomer(updated);
          }}
        />
      )}
    </div>
  );
}
