"use client";

import { useEffect, useState, useCallback } from "react";
import type { CurrencyCode } from "@/lib/types";
import { formatMoney } from "@/lib/currency";

interface InventoryItem {
  id: string;
  name: string;
  sku: string | null;
  category: string | null;
  unit: string;
  stock: number;
  min_stock: number;
  cost_per_unit: number;
  notes: string | null;
  updated_at: string;
}

interface Movement {
  id: string;
  item_id: string;
  type: "entrada" | "salida" | "ajuste";
  quantity: number;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  inventory_items: { name: string; unit: string } | null;
}

const UNITS = ["pz", "kg", "g", "L", "ml", "caja", "bolsa", "docena", "lata", "paquete"];
const TYPE_LABEL: Record<string, { label: string; color: string }> = {
  entrada: { label: "Entrada", color: "text-emerald-700 bg-emerald-50" },
  salida: { label: "Salida", color: "text-red-700 bg-red-50" },
  ajuste: { label: "Ajuste", color: "text-blue-700 bg-blue-50" },
};

function statusOf(item: InventoryItem) {
  if (item.stock <= 0) return { label: "Sin stock", color: "bg-red-100 text-red-700" };
  if (item.stock <= item.min_stock) return { label: "Stock bajo", color: "bg-amber-100 text-amber-700" };
  return { label: "Normal", color: "bg-emerald-100 text-emerald-700" };
}

export default function InventoryView({ currency = "MXN" }: { currency?: CurrencyCode }) {
  const [tab, setTab] = useState<"stock" | "movements">("stock");
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("Todos");
  const [page, setPage] = useState(1);
  const PER_PAGE = 10;

  const [showItemModal, setShowItemModal] = useState(false);
  const [editItem, setEditItem] = useState<InventoryItem | null>(null);
  const [showMovModal, setShowMovModal] = useState(false);
  const [movItem, setMovItem] = useState<InventoryItem | null>(null);
  const [platformWa, setPlatformWa] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/platform-settings").then((r) => r.json()).then((d) => setPlatformWa(d.support_whatsapp ?? null)).catch(() => {});
  }, []);

  const fmt = (n: number) => formatMoney(n, currency);

  const loadItems = useCallback(async () => {
    setLoading(true);
    const r = await fetch("/api/admin/inventory");
    const d = await r.json();
    setItems(d.items ?? []);
    setLoading(false);
  }, []);

  const loadMovements = useCallback(async () => {
    const r = await fetch("/api/admin/inventory/movements");
    const d = await r.json();
    setMovements(d.movements ?? []);
  }, []);

  useEffect(() => { loadItems(); }, [loadItems]);
  useEffect(() => { if (tab === "movements") loadMovements(); }, [tab, loadMovements]);

  // Stats
  const totalItems = items.length;
  const totalUnits = items.reduce((s, i) => s + i.stock, 0);
  const lowStock = items.filter((i) => i.stock > 0 && i.stock <= i.min_stock).length;
  const noStock = items.filter((i) => i.stock <= 0).length;
  const totalValue = items.reduce((s, i) => s + i.stock * i.cost_per_unit, 0);

  // Filters
  const categories = ["Todos", ...Array.from(new Set(items.map((i) => i.category ?? "Sin categoría")))];
  const filtered = items.filter((i) => {
    const matchSearch = search === "" || i.name.toLowerCase().includes(search.toLowerCase()) || (i.sku ?? "").toLowerCase().includes(search.toLowerCase());
    const matchCat = categoryFilter === "Todos" || (i.category ?? "Sin categoría") === categoryFilter;
    return matchSearch && matchCat;
  });
  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const paged = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  async function deleteItem(id: string) {
    if (!confirm("¿Eliminar este producto del inventario?")) return;
    await fetch(`/api/admin/inventory?id=${id}`, { method: "DELETE" });
    loadItems();
  }

  return (
    <div className="space-y-5">
      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: "Productos", value: totalItems, color: "text-neutral-800" },
          { label: "Unidades", value: totalUnits.toFixed(2), color: "text-neutral-800" },
          { label: "Stock bajo", value: lowStock, color: lowStock > 0 ? "text-amber-600" : "text-neutral-800" },
          { label: "Sin stock", value: noStock, color: noStock > 0 ? "text-red-600" : "text-neutral-800" },
          { label: "Valor inventario", value: fmt(totalValue), color: "text-emerald-700" },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-neutral-100 bg-white p-4 shadow-sm">
            <p className="text-xs text-neutral-500">{s.label}</p>
            <p className={`mt-1 text-xl font-bold ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Low stock / no stock alerts */}
      {(lowStock > 0 || noStock > 0) && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2">
          <p className="text-sm font-bold text-amber-800">⚠️ Productos que necesitan atención</p>
          <ul className="space-y-1">
            {items.filter((i) => i.stock <= 0).map((i) => (
              <li key={i.id} className="flex items-center justify-between text-sm">
                <span className="text-red-700 font-medium">🔴 {i.name} — <strong>Sin stock</strong></span>
                <button onClick={() => { setMovItem(i); setShowMovModal(true); }}
                  className="text-xs rounded-lg border border-red-300 px-2 py-0.5 text-red-700 hover:bg-red-100">
                  + Entrada
                </button>
              </li>
            ))}
            {items.filter((i) => i.stock > 0 && i.stock <= i.min_stock).map((i) => (
              <li key={i.id} className="flex items-center justify-between text-sm">
                <span className="text-amber-700 font-medium">🟡 {i.name} — Stock bajo ({i.stock} {i.unit})</span>
                <button onClick={() => { setMovItem(i); setShowMovModal(true); }}
                  className="text-xs rounded-lg border border-amber-300 px-2 py-0.5 text-amber-700 hover:bg-amber-100">
                  + Entrada
                </button>
              </li>
            ))}
          </ul>
          {platformWa && (
            <a
              href={`https://wa.me/${platformWa.replace(/\D/g, "")}?text=${encodeURIComponent(`Hola, necesito apoyo con mi inventario. Tengo ${noStock} producto(s) sin stock y ${lowStock} con stock bajo.`)}`}
              target="_blank" rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700">
              💬 Solicitar apoyo por WhatsApp
            </a>
          )}
        </div>
      )}

      {/* Tabs + actions */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex gap-1 rounded-xl bg-neutral-100 p-1">
          {(["stock", "movements"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition-colors ${tab === t ? "bg-white shadow text-neutral-800" : "text-neutral-500 hover:text-neutral-700"}`}>
              {t === "stock" ? "Stock actual" : "Movimientos"}
            </button>
          ))}
        </div>
        <button onClick={() => { setEditItem(null); setShowItemModal(true); }}
          className="rounded-xl bg-[#E8552A] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#d14a24]">
          + Agregar producto
        </button>
      </div>

      {tab === "stock" && (
        <>
          {/* Search + filter */}
          <div className="flex gap-3 flex-wrap">
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Buscar por nombre o SKU…"
              className="flex-1 min-w-48 rounded-xl border border-neutral-200 px-4 py-2 text-sm outline-none focus:border-[#E8552A]" />
            <select value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
              className="rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-[#E8552A]">
              {categories.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>

          {/* Table */}
          <div className="overflow-x-auto rounded-xl border border-neutral-100 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-neutral-100 text-left text-xs font-semibold text-neutral-500 uppercase tracking-wide">
                  <th className="px-4 py-3">Producto</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Categoría</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Valor</th>
                  <th className="px-4 py-3">Estatus</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-neutral-400">Cargando…</td></tr>
                )}
                {!loading && paged.length === 0 && (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-neutral-400">Sin productos. Agrega tu primer producto.</td></tr>
                )}
                {paged.map((item) => {
                  const st = statusOf(item);
                  return (
                    <tr key={item.id} className="border-b border-neutral-50 hover:bg-neutral-50/60">
                      <td className="px-4 py-3 font-medium text-neutral-800">{item.name}</td>
                      <td className="px-4 py-3 text-neutral-500 font-mono text-xs">{item.sku ?? "—"}</td>
                      <td className="px-4 py-3 text-neutral-500">{item.category ?? "—"}</td>
                      <td className="px-4 py-3">
                        <span className={item.stock <= 0 ? "font-bold text-red-600" : item.stock <= item.min_stock ? "font-bold text-amber-600" : "font-semibold text-neutral-800"}>
                          {item.stock}
                        </span>
                        <span className="ml-1 text-xs text-neutral-400">{item.unit}</span>
                        {item.min_stock > 0 && <span className="ml-1 text-xs text-neutral-400">/ mín {item.min_stock}</span>}
                      </td>
                      <td className="px-4 py-3 text-neutral-700">{fmt(item.stock * item.cost_per_unit)}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${st.color}`}>● {st.label}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2 justify-end">
                          <button onClick={() => { setMovItem(item); setShowMovModal(true); }}
                            title="Registrar movimiento"
                            className="rounded-lg border border-neutral-200 px-2 py-1 text-xs text-neutral-600 hover:border-[#E8552A] hover:text-[#E8552A]">
                            ↕ Mov.
                          </button>
                          <button onClick={() => { setEditItem(item); setShowItemModal(true); }}
                            title="Editar"
                            className="rounded-lg border border-neutral-200 px-2 py-1 text-xs text-neutral-600 hover:bg-neutral-100">
                            ✏️
                          </button>
                          <button onClick={() => deleteItem(item.id)}
                            title="Eliminar"
                            className="rounded-lg border border-neutral-200 px-2 py-1 text-xs text-red-500 hover:border-red-300 hover:bg-red-50">
                            🗑
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between text-sm text-neutral-500">
              <span>Mostrando {(page - 1) * PER_PAGE + 1}–{Math.min(page * PER_PAGE, filtered.length)} de {filtered.length}</span>
              <div className="flex gap-1">
                <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}
                  className="rounded-lg border border-neutral-200 px-3 py-1 disabled:opacity-40 hover:bg-neutral-50">‹</button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                  <button key={n} onClick={() => setPage(n)}
                    className={`rounded-lg border px-3 py-1 ${n === page ? "border-[#E8552A] bg-[#E8552A] text-white font-semibold" : "border-neutral-200 hover:bg-neutral-50"}`}>
                    {n}
                  </button>
                ))}
                <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                  className="rounded-lg border border-neutral-200 px-3 py-1 disabled:opacity-40 hover:bg-neutral-50">›</button>
              </div>
            </div>
          )}
        </>
      )}

      {tab === "movements" && (
        <div className="overflow-x-auto rounded-xl border border-neutral-100 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-100 text-left text-xs font-semibold text-neutral-500 uppercase tracking-wide">
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Producto</th>
                <th className="px-4 py-3">Tipo</th>
                <th className="px-4 py-3">Cantidad</th>
                <th className="px-4 py-3">Notas</th>
                <th className="px-4 py-3">Registrado por</th>
              </tr>
            </thead>
            <tbody>
              {movements.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-neutral-400">Sin movimientos registrados aún.</td></tr>
              )}
              {movements.map((m) => {
                const t = TYPE_LABEL[m.type];
                return (
                  <tr key={m.id} className="border-b border-neutral-50 hover:bg-neutral-50/60">
                    <td className="px-4 py-3 text-neutral-500 whitespace-nowrap">
                      {new Date(m.created_at).toLocaleDateString("es-MX", { day: "2-digit", month: "short" })}{" "}
                      {new Date(m.created_at).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="px-4 py-3 font-medium text-neutral-800">{m.inventory_items?.name ?? "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${t.color}`}>{t.label}</span>
                    </td>
                    <td className="px-4 py-3 font-semibold">
                      {m.type === "salida" ? "-" : "+"}{m.quantity} {m.inventory_items?.unit ?? ""}
                    </td>
                    <td className="px-4 py-3 text-neutral-500">{m.notes ?? "—"}</td>
                    <td className="px-4 py-3 text-neutral-500">{m.created_by ?? "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Item modal */}
      {showItemModal && (
        <ItemModal
          item={editItem}
          onClose={() => setShowItemModal(false)}
          onSaved={() => { setShowItemModal(false); loadItems(); }}
        />
      )}

      {/* Movement modal */}
      {showMovModal && movItem && (
        <MovementModal
          item={movItem}
          onClose={() => setShowMovModal(false)}
          onSaved={() => { setShowMovModal(false); loadItems(); loadMovements(); }}
        />
      )}
    </div>
  );
}

function ItemModal({ item, onClose, onSaved }: { item: InventoryItem | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(item?.name ?? "");
  const [sku, setSku] = useState(item?.sku ?? "");
  const [category, setCategory] = useState(item?.category ?? "");
  const [unit, setUnit] = useState(item?.unit ?? "pz");
  const [stock, setStock] = useState(item?.stock?.toString() ?? "0");
  const [minStock, setMinStock] = useState(item?.min_stock?.toString() ?? "0");
  const [costPerUnit, setCostPerUnit] = useState(item?.cost_per_unit?.toString() ?? "0");
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (!name.trim()) return;
    setSaving(true);
    if (item) {
      await fetch("/api/admin/inventory", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, name, sku, category, unit, minStock: parseFloat(minStock) || 0, costPerUnit: parseFloat(costPerUnit) || 0, notes }),
      });
    } else {
      await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, sku, category, unit, stock: parseFloat(stock) || 0, minStock: parseFloat(minStock) || 0, costPerUnit: parseFloat(costPerUnit) || 0, notes }),
      });
    }
    setSaving(false);
    onSaved();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4">
      <div className="my-4 w-full max-w-md rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
          <h2 className="font-bold text-neutral-800">{item ? "Editar producto" : "Nuevo producto"}</h2>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-700">✕</button>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-500 mb-1">Nombre *</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: Aceite de oliva"
              className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-[#E8552A]" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-500 mb-1">SKU</label>
              <input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="Ej: INV-001"
                className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-[#E8552A]" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-500 mb-1">Categoría</label>
              <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Ej: Bebidas"
                className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-[#E8552A]" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-500 mb-1">Unidad</label>
              <select value={unit} onChange={(e) => setUnit(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-[#E8552A]">
                {UNITS.map((u) => <option key={u}>{u}</option>)}
              </select>
            </div>
            {!item && (
              <div>
                <label className="block text-xs font-semibold text-neutral-500 mb-1">Stock inicial</label>
                <input type="number" min="0" value={stock} onChange={(e) => setStock(e.target.value)}
                  className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-[#E8552A]" />
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-500 mb-1">Stock mínimo</label>
              <input type="number" min="0" value={minStock} onChange={(e) => setMinStock(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-[#E8552A]" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-500 mb-1">Costo por unidad</label>
              <input type="number" min="0" step="0.01" value={costPerUnit} onChange={(e) => setCostPerUnit(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-[#E8552A]" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-500 mb-1">Notas</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notas opcionales"
              className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-[#E8552A]" />
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={onClose} className="flex-1 rounded-xl border border-neutral-200 py-2.5 text-sm font-semibold text-neutral-600">Cancelar</button>
            <button onClick={handleSave} disabled={saving || !name.trim()}
              className="flex-1 rounded-xl bg-[#E8552A] py-2.5 text-sm font-semibold text-white disabled:opacity-50">
              {saving ? "Guardando…" : item ? "Guardar cambios" : "Agregar producto"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function MovementModal({ item, onClose, onSaved }: { item: InventoryItem; onClose: () => void; onSaved: () => void }) {
  const [type, setType] = useState<"entrada" | "salida" | "ajuste">("entrada");
  const [quantity, setQuantity] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (!quantity || parseFloat(quantity) <= 0) return;
    setSaving(true);
    await fetch("/api/admin/inventory/movements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId: item.id, type, quantity: parseFloat(quantity), notes }),
    });
    setSaving(false);
    onSaved();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
          <div>
            <h2 className="font-bold text-neutral-800">Registrar movimiento</h2>
            <p className="text-xs text-neutral-500 mt-0.5">{item.name} · Stock actual: <strong>{item.stock} {item.unit}</strong></p>
          </div>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-700">✕</button>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-500 mb-2">Tipo de movimiento</label>
            <div className="grid grid-cols-3 gap-2">
              {(["entrada", "salida", "ajuste"] as const).map((t) => (
                <button key={t} onClick={() => setType(t)}
                  className={`rounded-xl border py-2 text-sm font-semibold transition-colors ${type === t ? (t === "entrada" ? "border-emerald-500 bg-emerald-50 text-emerald-700" : t === "salida" ? "border-red-400 bg-red-50 text-red-700" : "border-blue-400 bg-blue-50 text-blue-700") : "border-neutral-200 text-neutral-600 hover:bg-neutral-50"}`}>
                  {t === "entrada" ? "↓ Entrada" : t === "salida" ? "↑ Salida" : "⇆ Ajuste"}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-500 mb-1">Cantidad ({item.unit})</label>
            <input type="number" min="0.01" step="0.01" value={quantity} onChange={(e) => setQuantity(e.target.value)}
              placeholder="0"
              className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-[#E8552A]" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-500 mb-1">Notas</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej: Compra proveedor, merma…"
              className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-[#E8552A]" />
          </div>
          <div className="flex gap-3">
            <button onClick={onClose} className="flex-1 rounded-xl border border-neutral-200 py-2.5 text-sm font-semibold text-neutral-600">Cancelar</button>
            <button onClick={handleSave} disabled={saving || !quantity || parseFloat(quantity) <= 0}
              className="flex-1 rounded-xl bg-[#E8552A] py-2.5 text-sm font-semibold text-white disabled:opacity-50">
              {saving ? "Guardando…" : "Registrar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
