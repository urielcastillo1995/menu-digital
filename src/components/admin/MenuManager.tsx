"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Category, CurrencyCode, Product, Role } from "@/lib/types";
import { formatMoney } from "@/lib/currency";
import { tagText, type ResolvedMenu } from "@/lib/tags";
import { t } from "@/lib/i18n";
import ProductEditor from "./ProductEditor";

export default function MenuManager({
  categories, products, currency, role, maxLanguages, videoAllowed, maxProducts, menu,
}: {
  categories: Category[];
  products: Product[];
  currency: CurrencyCode;
  role: Role;
  maxLanguages: number;
  videoAllowed: boolean;
  maxProducts: number | null;
  menu: ResolvedMenu;
}) {
  const router = useRouter();
  const canEdit = role === "RESTAURANT_ADMIN" || role === "SUPER_ADMIN";
  const atLimit = maxProducts !== null && products.length >= maxProducts;

  const [cats, setCats] = useState<Category[]>(categories);
  const [prods, setProds] = useState<Product[]>(products);
  const [editing, setEditing] = useState<Product | { categoryId: string } | null>(null);
  const [schedulingCat, setSchedulingCat] = useState<Category | null>(null);

  async function saveSchedule(id: string, schedule: { start: string; end: string } | null) {
    setCats((cur) => cur.map((c) => (c.id === id ? { ...c, schedule } : c)));
    setSchedulingCat(null);
    await fetch("/api/admin/categories", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, schedule }),
    });
  }

  async function saveCategoryLayout(id: string, layout: string) {
    setCats((cur) => cur.map((c) => (c.id === id ? { ...c, layout: layout as Category["layout"] } : c)));
    await fetch("/api/admin/categories", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, layout }),
    });
  }

  async function toggleSkipKitchen(id: string, skipKitchen: boolean) {
    setCats((cur) => cur.map((c) => (c.id === id ? { ...c, skipKitchen } : c)));
    await fetch("/api/admin/categories", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, skipKitchen }),
    });
  }

  // Re-seed from server after refresh.
  useEffect(() => { setCats(categories); }, [categories]);
  useEffect(() => { setProds(products); }, [products]);

  const dragCat = useRef<number | null>(null);
  const dragProd = useRef<{ catId: string; index: number } | null>(null);
  const [overCat, setOverCat] = useState<number | null>(null);

  async function persistReorder(kind: "category" | "product", ids: string[]) {
    await fetch("/api/admin/reorder", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, ids }),
    });
  }

  // --- Category drag ---
  function onCatDrop(targetIndex: number) {
    const from = dragCat.current;
    dragCat.current = null;
    setOverCat(null);
    if (from === null || from === targetIndex) return;
    const next = [...cats].sort((a, b) => a.order - b.order);
    const [moved] = next.splice(from, 1);
    next.splice(targetIndex, 0, moved);
    const reordered = next.map((c, i) => ({ ...c, order: i + 1 }));
    setCats(reordered);
    persistReorder("category", reordered.map((c) => c.id));
  }

  // --- Product drag (within a category) ---
  function onProdDrop(catId: string, targetIndex: number) {
    const src = dragProd.current;
    dragProd.current = null;
    if (!src || src.catId !== catId) return;
    const inCat = prods.filter((p) => p.categoryId === catId).sort((a, b) => a.order - b.order);
    if (src.index === targetIndex) return;
    const [moved] = inCat.splice(src.index, 1);
    inCat.splice(targetIndex, 0, moved);
    const reordered = inCat.map((p, i) => ({ ...p, order: i + 1 }));
    setProds((cur) => cur.map((p) => reordered.find((r) => r.id === p.id) ?? p));
    persistReorder("product", reordered.map((p) => p.id));
  }

  async function toggleAvailable(id: string, available: boolean) {
    setProds((cur) => cur.map((p) => (p.id === id ? { ...p, available } : p)));
    await fetch("/api/admin/products", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, available }),
    });
  }

  async function toggleProdVisible(id: string, visible: boolean) {
    setProds((cur) => cur.map((p) => (p.id === id ? { ...p, visible } : p)));
    await fetch("/api/admin/products", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, visible }),
    });
  }

  async function toggleCatVisible(id: string, visible: boolean) {
    setCats((cur) => cur.map((c) => (c.id === id ? { ...c, visible } : c)));
    await fetch("/api/admin/categories", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, visible }),
    });
  }

  async function remove(id: string) {
    if (!confirm("¿Eliminar este producto?")) return;
    setProds((cur) => cur.filter((p) => p.id !== id));
    await fetch("/api/admin/products", {
      method: "DELETE", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
  }

  async function addCategory() {
    const name = prompt("Nombre de la categoría (en español)");
    if (!name?.trim()) return;
    await fetch("/api/admin/categories", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: { es: name.trim() } }),
    });
    router.refresh();
  }

  async function removeCategory(id: string) {
    if (!confirm("¿Eliminar la categoría y sus productos?")) return;
    await fetch("/api/admin/categories", {
      method: "DELETE", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    router.refresh();
  }

  const catOptions = cats.map((c) => ({ id: c.id, label: c.name.es }));
  const orderedCats = [...cats].sort((a, b) => a.order - b.order);

  return (
    <div className="space-y-5">
      {canEdit && (
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={addCategory} className="rounded-full border border-neutral-300 px-4 py-1.5 text-sm">+ Categoría</button>
          {cats.length > 0 && (
            <button onClick={() => !atLimit && setEditing({ categoryId: orderedCats[0].id })} disabled={atLimit}
              className="rounded-full bg-[#E8552A] px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-40">
              + Producto
            </button>
          )}
          {atLimit && <span className="text-xs text-amber-600">Límite del plan ({maxProducts})</span>}
          <span className="ml-auto text-xs text-neutral-400">Arrastra ⠿ para reordenar</span>
        </div>
      )}

      {cats.length === 0 && (
        <p className="rounded-2xl bg-white p-8 text-center text-sm text-neutral-400">
          Aún no hay categorías. Crea la primera para empezar tu menú.
        </p>
      )}

      {orderedCats.map((cat, ci) => {
        const items = prods.filter((p) => p.categoryId === cat.id).sort((a, b) => a.order - b.order);
        const hidden = cat.visible === false;
        return (
          <section
            key={cat.id}
            onDragOver={(e) => { if (dragCat.current !== null) { e.preventDefault(); setOverCat(ci); } }}
            onDrop={() => { if (dragCat.current !== null) onCatDrop(ci); }}
            className={`rounded-2xl transition ${hidden ? "opacity-60" : ""} ${overCat === ci && dragCat.current !== ci ? "ring-2 ring-[#E8552A]/50" : ""}`}
          >
            <div
              className="mb-2 flex items-center gap-2"
              onDragOver={(e) => { if (dragCat.current !== null) { e.preventDefault(); setOverCat(ci); } }}
              onDrop={(e) => { if (dragCat.current !== null) { e.stopPropagation(); onCatDrop(ci); } }}
            >
              {canEdit && (
                <span
                  draggable
                  onDragStart={() => (dragCat.current = ci)}
                  onDragEnd={() => { dragCat.current = null; setOverCat(null); }}
                  className="cursor-grab select-none text-lg leading-none text-neutral-400 hover:text-neutral-700 active:cursor-grabbing"
                  title="Arrastrar para reordenar categoría"
                >⠿</span>
              )}
              <h2 className="text-sm font-bold uppercase tracking-wide text-neutral-500">{cat.name.es}</h2>
              {cat.schedule?.start && cat.schedule?.end && (
                <span className="rounded-full bg-[#E8552A]/10 px-2 py-0.5 text-[10px] font-semibold text-[#E8552A]">⏰ {cat.schedule.start}–{cat.schedule.end}</span>
              )}
              {hidden && <span className="rounded-full bg-neutral-200 px-2 py-0.5 text-[10px] text-neutral-600">Oculta</span>}
              {canEdit && (
                <div className="ml-auto flex items-center gap-2">
                  <select
                    value={cat.layout ?? "grid"}
                    onChange={(e) => saveCategoryLayout(cat.id, e.target.value)}
                    className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-600"
                    title="Estilo de esta categoría"
                  >
                    <option value="grid">⊞ Cuadrícula</option>
                    <option value="list">☰ Lista</option>
                    <option value="carouselH">↔ Carrusel</option>
                    <option value="carousel3d">🎡 Arco 3D</option>
                  </select>
                  <button
                    onClick={() => toggleSkipKitchen(cat.id, !cat.skipKitchen)}
                    title={cat.skipKitchen ? "Esta categoría salta cocina (toca para desactivar)" : "Activar: items van directo a Listo sin pasar por cocina"}
                    className={`rounded-lg border px-2 py-1 text-xs font-semibold transition-colors ${cat.skipKitchen ? "border-blue-300 bg-blue-50 text-blue-600" : "border-neutral-200 bg-white text-neutral-400 hover:text-neutral-600"}`}
                  >
                    {cat.skipKitchen ? "🍹 Sin cocina" : "🍳 Cocina"}
                  </button>
                  <button onClick={() => setSchedulingCat(cat)} className="text-neutral-400 hover:text-neutral-700" title="Horario de la categoría">⏰</button>
                  <button onClick={() => toggleCatVisible(cat.id, hidden)} className="text-neutral-400 hover:text-neutral-700" title={hidden ? "Mostrar" : "Ocultar"}>
                    {hidden ? "🙈" : "👁️"}
                  </button>
                  <button onClick={() => removeCategory(cat.id)} className="text-neutral-300 hover:text-red-500" title="Eliminar categoría">🗑</button>
                </div>
              )}
            </div>

            <div className="divide-y rounded-2xl bg-white shadow-sm">
              {items.length === 0 && <p className="p-4 text-sm text-neutral-300">Sin productos.</p>}
              {items.map((p, pi) => {
                const pHidden = p.visible === false;
                return (
                  <div
                    key={p.id}
                    onDragOver={(e) => { if (dragProd.current) e.preventDefault(); }}
                    onDrop={(e) => { if (dragProd.current) { e.stopPropagation(); onProdDrop(cat.id, pi); } }}
                    className={`flex items-center gap-2 p-3 ${!p.available || pHidden ? "opacity-60" : ""}`}
                  >
                    {canEdit && (
                      <span
                        draggable
                        onDragStart={(e) => { e.stopPropagation(); dragProd.current = { catId: cat.id, index: pi }; }}
                        className="cursor-grab select-none text-neutral-300 hover:text-neutral-500"
                        title="Arrastrar para reordenar"
                      >⠿</span>
                    )}
                    {p.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.imageUrl} alt="" className="h-12 w-12 rounded-xl object-cover" />
                    ) : (
                      <div className="grid h-12 w-12 place-items-center rounded-xl bg-neutral-100 text-lg">🍽️</div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <p className="truncate text-sm font-semibold">{t(p.name, "es")}</p>
                        {menu.sections.badges && p.badges.map((b) => <span key={b} title={b}>{tagText("badge", b, menu.badges, "es").emoji}</span>)}
                        {pHidden && <span className="rounded-full bg-neutral-200 px-1.5 text-[10px] text-neutral-600">Oculto</span>}
                      </div>
                      <div className="mt-0.5 flex flex-wrap gap-1 text-xs text-neutral-400">
                        {menu.sections.diet && p.dietTags.map((d) => <span key={d}>{tagText("diet", d, menu.diet, "es").emoji}</span>)}
                        {menu.sections.allergens && p.allergens.map((a) => <span key={a} title={a}>{tagText("allergen", a, menu.allergens, "es").emoji}</span>)}
                      </div>
                    </div>
                    <span className="text-sm font-bold">{formatMoney(p.price, currency)}</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={p.available}
                      onClick={() => toggleAvailable(p.id, !p.available)}
                      title={p.available ? "Disponible — clic para agotar" : "Agotado — clic para activar"}
                      className="flex items-center gap-1.5"
                    >
                      <span className={`hidden text-xs font-semibold sm:inline ${p.available ? "text-emerald-600" : "text-neutral-400"}`}>
                        {p.available ? "Disponible" : "Agotado"}
                      </span>
                      <span className={`relative h-5 w-9 rounded-full transition-colors ${p.available ? "bg-emerald-500" : "bg-neutral-300"}`}>
                        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${p.available ? "left-[18px]" : "left-0.5"}`} />
                      </span>
                    </button>
                    {canEdit && (
                      <>
                        <button onClick={() => toggleProdVisible(p.id, pHidden)} className="text-neutral-400 hover:text-neutral-700" title={pHidden ? "Mostrar" : "Ocultar"}>
                          {pHidden ? "🙈" : "👁️"}
                        </button>
                        <button onClick={() => setEditing(p)} className="text-neutral-400 hover:text-neutral-700" title="Editar">✎</button>
                        <button onClick={() => remove(p.id)} className="text-neutral-300 hover:text-red-500" title="Eliminar">🗑</button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      {editing && canEdit && (
        <ProductEditor
          initial={editing}
          categories={catOptions}
          allProducts={prods
            .filter((p) => !("id" in editing) || p.id !== editing.id)
            .map((p) => ({ id: p.id, label: t(p.name, "es"), price: p.price }))}
          currency={currency}
          maxLanguages={maxLanguages}
          videoAllowed={videoAllowed}
          menu={menu}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); router.refresh(); }}
        />
      )}

      {schedulingCat && canEdit && (
        <CategoryScheduleModal
          category={schedulingCat}
          onClose={() => setSchedulingCat(null)}
          onSave={(sched) => saveSchedule(schedulingCat.id, sched)}
        />
      )}
    </div>
  );
}

function CategoryScheduleModal({
  category, onClose, onSave,
}: {
  category: Category;
  onClose: () => void;
  onSave: (schedule: { start: string; end: string } | null) => void;
}) {
  const [scheduled, setScheduled] = useState(Boolean(category.schedule?.start && category.schedule?.end));
  const [start, setStart] = useState(category.schedule?.start ?? "07:00");
  const [end, setEnd] = useState(category.schedule?.end ?? "12:00");

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div className="w-full max-w-sm rounded-t-3xl bg-white p-5 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-1 flex items-center justify-between">
          <h2 className="text-lg font-bold">Horario de "{category.name.es}"</h2>
          <button onClick={onClose} className="text-neutral-400">✕</button>
        </div>
        <p className="mb-4 text-sm text-neutral-500">
          Controla cuándo se muestra esta categoría en el menú del comensal.
        </p>

        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setScheduled(false)}
            className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-sm ${!scheduled ? "border-brand bg-[#E8552A]/10 font-semibold text-[#E8552A]" : "border-neutral-200 text-neutral-600"}`}
          >
            <span>🕒 Disponible todo el tiempo</span>
            {!scheduled && <span>✓</span>}
          </button>
          <button
            type="button"
            onClick={() => setScheduled(true)}
            className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-sm ${scheduled ? "border-brand bg-[#E8552A]/10 font-semibold text-[#E8552A]" : "border-neutral-200 text-neutral-600"}`}
          >
            <span>⏰ Solo en un horario</span>
            {scheduled && <span>✓</span>}
          </button>
        </div>

        {scheduled && (
          <div className="mt-3 flex items-center gap-2">
            <label className="flex-1 text-xs text-neutral-500">
              Desde
              <input type="time" value={start} onChange={(e) => setStart(e.target.value)} className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm" />
            </label>
            <span className="mt-4 text-neutral-400">a</span>
            <label className="flex-1 text-xs text-neutral-500">
              Hasta
              <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm" />
            </label>
          </div>
        )}
        {scheduled && (
          <p className="mt-2 text-[11px] text-neutral-400">
            Puedes usar el margen que quieras (ej. 07:00–08:00). Si la hora de fin es menor que la de inicio, cruza la medianoche (ej. 20:00–02:00).
          </p>
        )}

        <div className="mt-5 flex gap-2">
          <button onClick={onClose} className="flex-1 rounded-xl border border-neutral-200 py-2.5 text-sm">Cancelar</button>
          <button
            onClick={() => onSave(scheduled ? { start, end } : null)}
            className="flex-1 rounded-xl bg-[#E8552A] py-2.5 text-sm font-semibold text-white"
          >
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
}
