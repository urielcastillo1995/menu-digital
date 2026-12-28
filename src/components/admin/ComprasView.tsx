"use client";

import { useState, useEffect, useCallback } from "react";

// ─── Types ─────────────────────────────────────────────────────────────────
interface Supplier {
  id: string;
  name: string;
  contact_name?: string;
  phone?: string;
  email?: string;
  notes?: string;
}

interface POItem {
  id?: string;
  product_name: string;
  unit_price: number;
  quantity: number;
  received: number;
  subtotal: number;
}

interface PurchaseOrder {
  id: string;
  number: string;
  status: "pending" | "partial" | "received" | "cancelled";
  supplier_name?: string;
  notes?: string;
  subtotal: number;
  tax: number;
  total: number;
  created_at: string;
  items?: POItem[];
}

const STATUS_LABEL: Record<string, { label: string; color: string }> = {
  pending:   { label: "Pendiente",             color: "bg-yellow-100 text-yellow-700" },
  partial:   { label: "Recibida parcialmente", color: "bg-orange-100 text-orange-700" },
  received:  { label: "Recibida",              color: "bg-green-100  text-green-700"  },
  cancelled: { label: "Cancelada",             color: "bg-red-100    text-red-700"    },
};

// ─── Main component ────────────────────────────────────────────────────────
export default function ComprasView({ restaurantId, currency }: { restaurantId: string; currency: string }) {
  const [view, setView] = useState<"list" | "create" | "detail">("list");
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [selected, setSelected] = useState<PurchaseOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("all");

  const fmt = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency }).format(n);

  const load = useCallback(async () => {
    setLoading(true);
    const [oRes, sRes] = await Promise.all([
      fetch(`/api/admin/compras?restaurantId=${restaurantId}`),
      fetch(`/api/admin/suppliers?restaurantId=${restaurantId}`),
    ]);
    const oData = await oRes.json();
    const sData = await sRes.json();
    setOrders(oData.orders ?? []);
    setSuppliers(sData.suppliers ?? []);
    setLoading(false);
  }, [restaurantId]);

  useEffect(() => { load(); }, [load]);

  const openDetail = async (o: PurchaseOrder) => {
    const res = await fetch(`/api/admin/compras/${o.id}`);
    const data = await res.json();
    setSelected(data.order);
    setView("detail");
  };

  const filtered = filterStatus === "all" ? orders : orders.filter(o => o.status === filterStatus);

  if (view === "create") {
    return <CreateForm restaurantId={restaurantId} suppliers={suppliers} currency={currency} onSaved={() => { load(); setView("list"); }} onCancel={() => setView("list")} />;
  }

  if (view === "detail" && selected) {
    return <DetailView order={selected} currency={currency} fmt={fmt} onBack={() => { setView("list"); setSelected(null); }} onReload={() => openDetail(selected)} />;
  }

  // ── List view ──
  const totalOrdenes = orders.length;
  const totalPendiente = orders.filter(o => o.status === "pending" || o.status === "partial").reduce((s, o) => s + o.total, 0);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black">Compras</h1>
          <p className="text-sm text-neutral-500">Gestión de compras a proveedores</p>
        </div>
        <button onClick={() => setView("create")}
          className="flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-white"
          style={{ background: "#E8552A" }}>
          + Agregar orden
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-white p-4 shadow-sm border border-neutral-100">
          <p className="text-xs text-neutral-400 uppercase tracking-wide">Total órdenes</p>
          <p className="text-3xl font-black mt-1">{totalOrdenes}</p>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm border border-neutral-100">
          <p className="text-xs text-neutral-400 uppercase tracking-wide">Por pagar</p>
          <p className="text-2xl font-black mt-1 text-orange-600">{fmt(totalPendiente)}</p>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm border border-neutral-100">
          <p className="text-xs text-neutral-400 uppercase tracking-wide">Proveedores</p>
          <p className="text-3xl font-black mt-1">{suppliers.length}</p>
        </div>
      </div>

      {/* Filter */}
      <div className="flex gap-2 flex-wrap">
        {["all", "pending", "partial", "received", "cancelled"].map(s => (
          <button key={s} onClick={() => setFilterStatus(s)}
            className={`rounded-full px-3 py-1 text-xs font-semibold border transition-all ${filterStatus === s ? "text-white border-transparent" : "bg-white text-neutral-500 border-neutral-200"}`}
            style={filterStatus === s ? { background: "#E8552A", borderColor: "#E8552A" } : {}}>
            {s === "all" ? "Todos" : STATUS_LABEL[s]?.label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white shadow-sm border border-neutral-100 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-neutral-400">Cargando...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-neutral-400">
            <p className="text-3xl mb-2">🛒</p>
            <p className="font-semibold">Sin órdenes de compra</p>
            <p className="text-sm mt-1">Crea tu primera orden con el botón de arriba</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b bg-neutral-50 text-xs uppercase tracking-wide text-neutral-400">
              <tr>
                <th className="px-4 py-3 text-left">Número</th>
                <th className="px-4 py-3 text-left">Proveedor</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-left">Estatus</th>
                <th className="px-4 py-3 text-left">Fecha</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-50">
              {filtered.map(o => {
                const st = STATUS_LABEL[o.status];
                return (
                  <tr key={o.id} className="hover:bg-neutral-50 cursor-pointer" onClick={() => openDetail(o)}>
                    <td className="px-4 py-3 font-mono font-semibold text-neutral-700">{o.number}</td>
                    <td className="px-4 py-3 text-neutral-600">{o.supplier_name || "—"}</td>
                    <td className="px-4 py-3 text-right font-semibold">{fmt(o.total)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${st?.color}`}>{st?.label}</span>
                    </td>
                    <td className="px-4 py-3 text-neutral-400">{new Date(o.created_at).toLocaleDateString("es-MX")}</td>
                    <td className="px-4 py-3 text-neutral-400 text-right">›</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ─── Create form ──────────────────────────────────────────────────────────
function CreateForm({ restaurantId, suppliers, currency, onSaved, onCancel }: {
  restaurantId: string;
  suppliers: Supplier[];
  currency: string;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [supplierName, setSupplierName] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<POItem[]>([{ product_name: "", unit_price: 0, quantity: 1, received: 0, subtotal: 0 }]);
  const [saving, setSaving] = useState(false);
  const [showNewSupplier, setShowNewSupplier] = useState(false);
  const [newSupplier, setNewSupplier] = useState({ name: "", phone: "", email: "" });

  const fmt = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency }).format(n);

  function updateItem(i: number, field: keyof POItem, val: string | number) {
    setItems(prev => {
      const next = [...prev];
      const item = { ...next[i], [field]: val };
      item.subtotal = item.unit_price * item.quantity;
      next[i] = item;
      return next;
    });
  }

  function addItem() {
    setItems(prev => [...prev, { product_name: "", unit_price: 0, quantity: 1, received: 0, subtotal: 0 }]);
  }

  function removeItem(i: number) {
    setItems(prev => prev.filter((_, idx) => idx !== i));
  }

  const subtotal = items.reduce((s, i) => s + i.subtotal, 0);
  const tax = subtotal * 0.16;
  const total = subtotal + tax;

  async function saveSupplier() {
    if (!newSupplier.name.trim()) return;
    await fetch("/api/admin/suppliers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restaurantId, ...newSupplier }),
    });
    setSupplierName(newSupplier.name);
    setNewSupplier({ name: "", phone: "", email: "" });
    setShowNewSupplier(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (items.every(i => !i.product_name.trim())) return;
    setSaving(true);
    await fetch("/api/admin/compras", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restaurantId, supplierName, notes, items, subtotal, tax, total }),
    });
    setSaving(false);
    onSaved();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <button onClick={onCancel} className="text-sm text-neutral-400 hover:text-neutral-700">‹ Volver a compras</button>
      </div>
      <h1 className="text-2xl font-black">Agregar orden de compra</h1>

      <form onSubmit={submit} className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: products */}
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-2xl bg-white p-5 shadow-sm border border-neutral-100 space-y-4">
            <h2 className="font-black">Productos de la orden</h2>
            {items.map((item, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-5">
                  {i === 0 && <label className="text-xs text-neutral-400 mb-1 block">Producto *</label>}
                  <input value={item.product_name} onChange={e => updateItem(i, "product_name", e.target.value)}
                    placeholder="Nombre del producto" required
                    className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:outline-none focus:border-orange-400" />
                </div>
                <div className="col-span-2">
                  {i === 0 && <label className="text-xs text-neutral-400 mb-1 block">Precio unit.</label>}
                  <input type="number" min="0" step="0.01" value={item.unit_price || ""}
                    onChange={e => updateItem(i, "unit_price", parseFloat(e.target.value) || 0)}
                    placeholder="0.00"
                    className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:outline-none focus:border-orange-400" />
                </div>
                <div className="col-span-2">
                  {i === 0 && <label className="text-xs text-neutral-400 mb-1 block">Cant.</label>}
                  <input type="number" min="1" value={item.quantity}
                    onChange={e => updateItem(i, "quantity", parseInt(e.target.value) || 1)}
                    className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:outline-none focus:border-orange-400" />
                </div>
                <div className="col-span-2">
                  {i === 0 && <label className="text-xs text-neutral-400 mb-1 block">Subtotal</label>}
                  <div className="rounded-xl border border-neutral-100 bg-neutral-50 px-3 py-2 text-sm text-right text-neutral-500">
                    {fmt(item.subtotal)}
                  </div>
                </div>
                <div className="col-span-1 flex justify-center">
                  {items.length > 1 && (
                    <button type="button" onClick={() => removeItem(i)}
                      className="text-red-400 hover:text-red-600 text-lg leading-none mt-1">×</button>
                  )}
                </div>
              </div>
            ))}
            <button type="button" onClick={addItem}
              className="text-sm font-semibold hover:underline" style={{ color: "#E8552A" }}>
              + Agregar producto
            </button>
          </div>
        </div>

        {/* Right: info + totals */}
        <div className="space-y-4">
          <div className="rounded-2xl bg-white p-5 shadow-sm border border-neutral-100 space-y-4">
            <h2 className="font-black">Información</h2>
            <div>
              <label className="text-xs text-neutral-400 mb-1 block">Proveedor</label>
              <div className="flex gap-2">
                <select value={supplierName} onChange={e => setSupplierName(e.target.value)}
                  className="flex-1 rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:outline-none focus:border-orange-400">
                  <option value="">Seleccionar...</option>
                  {suppliers.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
                </select>
                <button type="button" onClick={() => setShowNewSupplier(v => !v)}
                  title="Nuevo proveedor"
                  className="rounded-xl border border-neutral-200 px-3 py-2 text-sm hover:bg-neutral-50">+</button>
              </div>
              {showNewSupplier && (
                <div className="mt-2 rounded-xl border border-orange-100 bg-orange-50 p-3 space-y-2">
                  <input value={newSupplier.name} onChange={e => setNewSupplier(v => ({ ...v, name: e.target.value }))}
                    placeholder="Nombre del proveedor *"
                    className="w-full rounded-lg border border-neutral-200 px-2 py-1.5 text-sm focus:outline-none" />
                  <input value={newSupplier.phone} onChange={e => setNewSupplier(v => ({ ...v, phone: e.target.value }))}
                    placeholder="Teléfono"
                    className="w-full rounded-lg border border-neutral-200 px-2 py-1.5 text-sm focus:outline-none" />
                  <input value={newSupplier.email} onChange={e => setNewSupplier(v => ({ ...v, email: e.target.value }))}
                    placeholder="Email"
                    className="w-full rounded-lg border border-neutral-200 px-2 py-1.5 text-sm focus:outline-none" />
                  <button type="button" onClick={saveSupplier}
                    className="w-full rounded-lg py-1.5 text-sm font-bold text-white" style={{ background: "#E8552A" }}>
                    Guardar proveedor
                  </button>
                </div>
              )}
            </div>
            <div>
              <label className="text-xs text-neutral-400 mb-1 block">Notas</label>
              <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3}
                className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:outline-none focus:border-orange-400 resize-none" />
            </div>
          </div>

          {/* Totals */}
          <div className="rounded-2xl bg-white p-5 shadow-sm border border-neutral-100 space-y-2">
            <h2 className="font-black mb-3">Totales</h2>
            <div className="flex justify-between text-sm text-neutral-500"><span>Subtotal</span><span>{fmt(subtotal)}</span></div>
            <div className="flex justify-between text-sm text-neutral-500"><span>IVA (16%)</span><span>{fmt(tax)}</span></div>
            <div className="flex justify-between font-black text-lg border-t pt-2 mt-2"><span>Total</span><span>{fmt(total)}</span></div>
            <p className="text-[10px] text-neutral-400">El impuesto se calcula automáticamente.</p>
          </div>

          <div className="flex gap-3">
            <button type="button" onClick={onCancel}
              className="flex-1 rounded-xl border border-neutral-200 py-2 text-sm font-semibold hover:bg-neutral-50">
              Cancelar
            </button>
            <button type="submit" disabled={saving}
              className="flex-1 rounded-xl py-2 text-sm font-bold text-white disabled:opacity-60"
              style={{ background: "#E8552A" }}>
              {saving ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

// ─── Detail view ──────────────────────────────────────────────────────────
function DetailView({ order, currency, fmt, onBack, onReload }: {
  order: PurchaseOrder;
  currency: string;
  fmt: (n: number) => string;
  onBack: () => void;
  onReload: () => void;
}) {
  const [updating, setUpdating] = useState(false);
  const st = STATUS_LABEL[order.status];

  async function changeStatus(status: string) {
    setUpdating(true);
    await fetch(`/api/admin/compras/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    setUpdating(false);
    onReload();
  }

  async function updateReceived(itemId: string, received: number) {
    await fetch(`/api/admin/compras/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId, received }),
    });
    onReload();
  }

  const pending = (order.items ?? []).filter(i => i.received < i.quantity).length;

  return (
    <div className="space-y-5">
      <button onClick={onBack} className="text-sm text-neutral-400 hover:text-neutral-700">‹ Volver a compras</button>

      {/* Header */}
      <div className="rounded-2xl bg-white p-5 shadow-sm border border-neutral-100">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <span className="font-mono font-black text-xl">{order.number}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${st?.color}`}>{st?.label}</span>
            </div>
            <p className="text-sm text-neutral-400">{new Date(order.created_at).toLocaleString("es-MX")}</p>
            {order.supplier_name && <p className="text-sm text-neutral-600 mt-1">Proveedor: <strong>{order.supplier_name}</strong></p>}
            {order.notes && <p className="text-sm text-neutral-500 mt-1 italic">"{order.notes}"</p>}
          </div>
          <div className="text-right">
            <p className="text-3xl font-black">{fmt(order.total)}</p>
            <div className="flex gap-2 mt-3 justify-end flex-wrap">
              {order.status !== "received" && order.status !== "cancelled" && (
                <button onClick={() => changeStatus("received")} disabled={updating}
                  className="rounded-xl bg-green-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-green-600 disabled:opacity-50">
                  ✓ Marcar recibida
                </button>
              )}
              {order.status !== "cancelled" && (
                <button onClick={() => changeStatus("cancelled")} disabled={updating}
                  className="rounded-xl border border-red-200 px-3 py-1.5 text-xs font-bold text-red-500 hover:bg-red-50 disabled:opacity-50">
                  Cancelar orden
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Products */}
        <div className="lg:col-span-2 rounded-2xl bg-white shadow-sm border border-neutral-100 overflow-hidden">
          <div className="px-5 py-4 border-b">
            <h2 className="font-black">Productos</h2>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-xs text-neutral-400 uppercase tracking-wide border-b">
              <tr>
                <th className="px-4 py-3 text-left">Producto</th>
                <th className="px-4 py-3 text-right">Cant.</th>
                <th className="px-4 py-3 text-right">Recibido</th>
                <th className="px-4 py-3 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-50">
              {(order.items ?? []).map((item, i) => {
                const pend = item.quantity - item.received;
                return (
                  <tr key={item.id ?? i}>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{item.product_name}</p>
                      {pend > 0 && <p className="text-xs text-orange-500 mt-0.5">Pendiente: {pend}</p>}
                    </td>
                    <td className="px-4 py-3 text-right">{item.quantity}</td>
                    <td className="px-4 py-3 text-right">
                      {order.status !== "received" && order.status !== "cancelled" ? (
                        <input type="number" min="0" max={item.quantity} defaultValue={item.received}
                          onBlur={e => {
                            const v = Math.min(parseInt(e.target.value) || 0, item.quantity);
                            if (item.id) updateReceived(item.id, v);
                          }}
                          className="w-16 rounded-lg border border-neutral-200 px-2 py-1 text-right text-sm focus:outline-none focus:border-orange-400" />
                      ) : (
                        <span>{item.received}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">{fmt(item.subtotal)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {pending > 0 && (
            <div className="px-5 py-3 bg-orange-50 border-t text-xs text-orange-600 font-semibold">
              {pending} producto(s) con unidades pendientes por recibir
            </div>
          )}
        </div>

        {/* Totals */}
        <div className="rounded-2xl bg-white p-5 shadow-sm border border-neutral-100 space-y-2 h-fit">
          <h2 className="font-black mb-3">Totales</h2>
          <div className="flex justify-between text-sm text-neutral-500"><span>Subtotal</span><span>{fmt(order.subtotal)}</span></div>
          <div className="flex justify-between text-sm text-neutral-500"><span>IVA (16%)</span><span>{fmt(order.tax)}</span></div>
          <div className="flex justify-between font-black text-lg border-t pt-2 mt-2"><span>Total</span><span>{fmt(order.total)}</span></div>
        </div>
      </div>
    </div>
  );
}
