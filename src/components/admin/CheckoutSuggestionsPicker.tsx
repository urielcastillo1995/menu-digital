"use client";

import { useState } from "react";

interface Product { id: string; name: string; categoryId: string; suggest: boolean }
interface CategoryGroup { id: string; name: string }

export default function CheckoutSuggestionsPicker({
  products,
  categories = [],
}: {
  products: Product[];
  categories?: CategoryGroup[];
}) {
  const [items, setItems] = useState<Product[]>(products);
  const [saving, setSaving] = useState<string | null>(null);
  const [openCats, setOpenCats] = useState<Set<string>>(new Set());

  function toggleCat(id: string) {
    setOpenCats((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  async function toggle(p: Product) {
    const next = !p.suggest;
    setItems((cur) => cur.map((x) => (x.id === p.id ? { ...x, suggest: next } : x)));
    setSaving(p.id);
    try {
      await fetch("/api/admin/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: p.id, suggestAtCheckout: next }),
      });
    } catch {
      setItems((cur) => cur.map((x) => (x.id === p.id ? { ...x, suggest: !next } : x)));
    } finally {
      setSaving(null);
    }
  }

  const chosen = items.filter((p) => p.suggest).length;

  // Build ordered groups: use categories order, then uncategorized
  const catOrder = categories.map((c) => c.id);
  const catMap = Object.fromEntries(categories.map((c) => [c.id, c.name]));
  const usedCatIds = Array.from(new Set(items.map((p) => p.categoryId))).sort(
    (a, b) => catOrder.indexOf(a) - catOrder.indexOf(b)
  );

  if (items.length === 0) {
    return (
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="mb-1 text-sm font-bold text-neutral-700">🍰 Sugerencias al pagar</h2>
        <p className="text-sm text-neutral-400">Aún no tienes productos.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm">
      <h2 className="mb-1 text-sm font-bold text-neutral-700">🍰 Sugerencias al pagar</h2>
      <p className="mb-4 text-xs text-neutral-400">
        Elige qué productos ofrecer cuando el comensal pide la cuenta. Aparecerán en la ventanita "¿No te vayas sin probar…?".
      </p>

      <div className="space-y-2">
        {usedCatIds.map((catId) => {
          const catName = catMap[catId] ?? "Sin categoría";
          const catItems = items.filter((p) => p.categoryId === catId);
          const selectedCount = catItems.filter((p) => p.suggest).length;
          const isOpen = openCats.has(catId);

          return (
            <div key={catId} className="overflow-hidden rounded-xl border border-neutral-200">
              {/* Category header */}
              <button
                type="button"
                onClick={() => toggleCat(catId)}
                className="flex w-full items-center justify-between bg-neutral-50 px-4 py-3 text-left"
              >
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-neutral-700">{catName}</span>
                  {selectedCount > 0 && (
                    <span className="rounded-full bg-[#E8552A]/10 px-2 py-0.5 text-[11px] font-bold text-[#E8552A]">
                      {selectedCount} seleccionado{selectedCount !== 1 ? "s" : ""}
                    </span>
                  )}
                </div>
                <span className={`text-neutral-400 transition-transform ${isOpen ? "rotate-180" : ""}`}>▾</span>
              </button>

              {/* Products list */}
              {isOpen && (
                <div className="divide-y divide-neutral-100 px-4">
                  {catItems.map((p) => (
                    <label
                      key={p.id}
                      className={`flex cursor-pointer items-center justify-between py-2.5 ${saving === p.id ? "opacity-50" : ""}`}
                    >
                      <span className="text-sm text-neutral-700">{p.name}</span>
                      <input
                        type="checkbox"
                        checked={p.suggest}
                        disabled={saving === p.id}
                        onChange={() => toggle(p)}
                        className="h-4 w-4 accent-[#E8552A]"
                      />
                    </label>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="mt-3 text-[11px] text-neutral-400">
        {chosen === 0
          ? "Ninguno seleccionado — no se mostrará ninguna sugerencia."
          : `${chosen} producto${chosen !== 1 ? "s" : ""} seleccionado${chosen !== 1 ? "s" : ""} en total.`}
      </p>
    </div>
  );
}
