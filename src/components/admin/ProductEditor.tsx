"use client";

import { useState, useEffect } from "react";
import type {
  CurrencyCode, I18nText, ModifierGroup, ModifierOption, Product, UpsellOption,
} from "@/lib/types";
import { formatMoney } from "@/lib/currency";
import type { ResolvedMenu } from "@/lib/tags";
import { LOCALE_LABELS } from "@/lib/i18n";
import { LOCALES } from "@/lib/types";
import { searchCatalog } from "@/lib/product-catalog";
import MediaUploader from "./MediaUploader";

type Draft = Omit<Product, "id" | "restaurantId" | "order"> & { id?: string };

export default function ProductEditor({
  initial, categories, allProducts, currency, maxLanguages, videoAllowed, menu, onClose, onSaved,
}: {
  initial: Product | { categoryId: string };
  categories: { id: string; label: string }[];
  allProducts: { id: string; label: string; price: number }[];
  currency: CurrencyCode;
  maxLanguages: number;
  videoAllowed: boolean;
  menu: ResolvedMenu;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = "id" in initial;
  const [draft, setDraft] = useState<Draft>(() =>
    isEdit
      ? { ...(initial as Product) }
      : {
          categoryId: (initial as { categoryId: string }).categoryId,
          name: { es: "" }, description: { es: "" }, ingredients: { es: "" },
          price: 0, imageUrl: "", videoUrl: "", allergens: [], dietTags: [],
          badges: [], spiceLevel: 0, available: true, upsells: [], modifierGroups: [], suggestAtCheckout: false,
        }
  );
  const [saving, setSaving] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [catQuery, setCatQuery] = useState("");
  const [catFocus, setCatFocus] = useState(false);
  const [invItems, setInvItems] = useState<{ id: string; name: string; unit: string }[]>([]);

  useEffect(() => {
    fetch("/api/admin/inventory").then((r) => r.json()).then((d) => setInvItems(d.items ?? [])).catch(() => {});
  }, []);
  const catMatches = catQuery.trim() ? searchCatalog(catQuery) : [];

  function pickCatalog(name: string) {
    setI18n("name", "es", name);
    setCatQuery("");
    setCatFocus(false);
  }

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const setI18n = (field: "name" | "description" | "ingredients", locale: string, val: string) =>
    setDraft((d) => ({ ...d, [field]: { ...d[field], [locale]: val } }));

  function toggleArr<T>(arr: T[], v: T): T[] {
    return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
  }

  // --- Combos / extras (upsell) ---
  const upsells = draft.upsells ?? [];
  const setUpsells = (next: UpsellOption[]) => set({ upsells: next });
  function addUpsell() {
    setUpsells([
      ...upsells,
      { id: `up_${Date.now().toString(36)}`, name: { es: "" }, price: 0, productIds: [] },
    ]);
  }
  function updateUpsell(i: number, patch: Partial<UpsellOption>) {
    setUpsells(upsells.map((o, idx) => (idx === i ? { ...o, ...patch } : o)));
  }
  function removeUpsell(i: number) {
    setUpsells(upsells.filter((_, idx) => idx !== i));
  }
  function toggleUpsellProduct(i: number, pid: string) {
    const o = upsells[i];
    const ids = o.productIds.includes(pid)
      ? o.productIds.filter((x) => x !== pid)
      : [...o.productIds, pid];
    updateUpsell(i, { productIds: ids });
  }
  const suggestedPrice = (ids: string[]) =>
    ids.reduce((s, id) => s + (allProducts.find((p) => p.id === id)?.price ?? 0), 0);

  // --- Modifier groups ---
  const modifierGroups = draft.modifierGroups ?? [];
  const setGroups = (next: ModifierGroup[]) => set({ modifierGroups: next });
  function addGroup() {
    setGroups([...modifierGroups, {
      id: `mg_${Date.now().toString(36)}`,
      name: { es: "" }, required: true, min: 1, max: 1,
      options: [{ id: `mo_${Date.now().toString(36)}`, name: { es: "" }, price: 0 }],
    }]);
  }
  function updateGroup(gi: number, patch: Partial<ModifierGroup>) {
    setGroups(modifierGroups.map((g, i) => i === gi ? { ...g, ...patch } : g));
  }
  function removeGroup(gi: number) { setGroups(modifierGroups.filter((_, i) => i !== gi)); }
  function addOption(gi: number) {
    const g = modifierGroups[gi];
    updateGroup(gi, { options: [...g.options, { id: `mo_${Date.now().toString(36)}`, name: { es: "" }, price: 0 }] });
  }
  function updateOption(gi: number, oi: number, patch: Partial<ModifierOption>) {
    const g = modifierGroups[gi];
    updateGroup(gi, { options: g.options.map((o, i) => i === oi ? { ...o, ...patch } : o) });
  }
  function removeOption(gi: number, oi: number) {
    const g = modifierGroups[gi];
    updateGroup(gi, { options: g.options.filter((_, i) => i !== oi) });
  }

  async function translateAll() {
    setTranslating(true);
    try {
      const targets = LOCALES.slice(0, maxLanguages).filter((l) => l !== "es");
      for (const field of ["name", "description", "ingredients"] as const) {
        const text = (draft[field] as I18nText).es;
        if (!text?.trim()) continue;
        const res = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, from: "es", to: targets }),
        });
        const data = await res.json();
        setDraft((d) => ({ ...d, [field]: { ...(d[field] as I18nText), ...data.translations } }));
      }
    } finally {
      setTranslating(false);
    }
  }

  async function save() {
    if (!(draft.name as I18nText).es.trim()) return;
    setSaving(true);
    try {
      if (isEdit) {
        await fetch("/api/admin/products", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: (initial as Product).id, ...draft }),
        });
      } else {
        await fetch("/api/admin/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft),
        });
      }
      onSaved();
    } finally {
      setSaving(false);
    }
  }

  const langs = LOCALES.slice(0, maxLanguages);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">{isEdit ? "Editar producto" : "Nuevo producto"}</h2>
          <button onClick={onClose} className="text-neutral-400">✕</button>
        </div>

        {/* Buscador de catálogo (autocompletar nombre) */}
        <div className="relative mb-3">
          <label className="text-xs text-neutral-500">
            Buscar en el catálogo
            <input
              value={catQuery}
              onChange={(e) => { setCatQuery(e.target.value); setCatFocus(true); }}
              onFocus={() => setCatFocus(true)}
              onBlur={() => setTimeout(() => setCatFocus(false), 150)}
              placeholder="Escribe y elige, ej. coca, tacos, flan…"
              className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm text-neutral-900"
            />
          </label>
          {catFocus && catMatches.length > 0 && (
            <ul className="absolute z-10 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-neutral-200 bg-white shadow-lg">
              {catMatches.map((m) => (
                <li key={m.name}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickCatalog(m.name)}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-neutral-50"
                  >
                    <span>{m.emoji} {m.name}</span>
                    <span className="shrink-0 text-[11px] text-neutral-400">{m.group}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-1 text-[11px] text-neutral-400">
            Al elegir, se llena el nombre. Puedes ajustarlo y agregar precio, foto, etc.
          </p>
        </div>

        {/* Category + price */}
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs text-neutral-500">
            Categoría
            <select value={draft.categoryId} onChange={(e) => set({ categoryId: e.target.value })}
              className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm text-neutral-900">
              {categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </label>
          <label className="text-xs text-neutral-500">
            Precio ({currency})
            <input type="number" value={draft.price} onChange={(e) => set({ price: Number(e.target.value) })}
              onFocus={(e) => { const t = e.target; setTimeout(() => t.select(), 0); }}
              className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm text-neutral-900" />
          </label>
        </div>

        {/* Base (es) texts */}
        <div className="mt-3 space-y-2">
          <Field label="Nombre (ES)" value={(draft.name as I18nText).es} onChange={(v) => setI18n("name", "es", v)} />
          <Field label="Descripción (ES)" value={(draft.description as I18nText).es} onChange={(v) => setI18n("description", "es", v)} textarea />
          <Field label="Incluye / ingredientes (ES)" value={(draft.ingredients as I18nText).es} onChange={(v) => setI18n("ingredients", "es", v)} textarea />
        </div>

        {/* Translate */}
        {maxLanguages > 1 && (
          <button onClick={translateAll} disabled={translating}
            className="mt-2 w-full rounded-xl border border-[#E8552A] py-2 text-sm font-semibold text-[#E8552A] disabled:opacity-50">
            {translating ? "Traduciendo…" : `🌐 Traducir a ${langs.length - 1} idiomas con IA`}
          </button>
        )}

        {/* Other languages (name) */}
        {langs.filter((l) => l !== "es").length > 0 && (
          <details className="mt-2 rounded-xl bg-neutral-50 p-3 text-sm">
            <summary className="cursor-pointer text-xs font-semibold text-neutral-500">Traducciones (editar a mano)</summary>
            <div className="mt-2 space-y-2">
              {langs.filter((l) => l !== "es").map((l) => (
                <div key={l}>
                  <p className="text-[11px] font-semibold text-neutral-400">{LOCALE_LABELS[l]}</p>
                  <input value={(draft.name as I18nText)[l] ?? ""} onChange={(e) => setI18n("name", l, e.target.value)}
                    placeholder="Nombre" className="mt-1 w-full rounded-lg border border-neutral-200 px-2 py-1 text-xs" />
                  <input value={(draft.description as I18nText)[l] ?? ""} onChange={(e) => setI18n("description", l, e.target.value)}
                    placeholder="Descripción" className="mt-1 w-full rounded-lg border border-neutral-200 px-2 py-1 text-xs" />
                </div>
              ))}
            </div>
          </details>
        )}

        {/* Media */}
        <div className="mt-3 space-y-3">
          <MediaUploader
            label="Foto del platillo"
            accept="image/*"
            currentUrl={draft.imageUrl}
            onUploaded={(url) => set({ imageUrl: url })}
          />
          {videoAllowed && (
            <MediaUploader
              label="Video (opcional)"
              accept="video/*"
              kind="video"
              currentUrl={draft.videoUrl}
              onUploaded={(url) => set({ videoUrl: url })}
            />
          )}
          <details className="text-xs text-neutral-400">
            <summary className="cursor-pointer">…o pegar una URL manualmente</summary>
            <div className="mt-2 space-y-2">
              <Field label="URL de foto" value={draft.imageUrl ?? ""} onChange={(v) => set({ imageUrl: v })} />
              {videoAllowed && <Field label="URL de video" value={draft.videoUrl ?? ""} onChange={(v) => set({ videoUrl: v })} />}
            </div>
          </details>
        </div>

        {/* Spice */}
        {menu.sections.spice && (
          <div className="mt-3">
            <p className="text-xs text-neutral-500">Nivel de picante</p>
            <div className="mt-1 flex gap-2">
              {[0, 1, 2, 3].map((n) => (
                <button key={n} onClick={() => set({ spiceLevel: n as Product["spiceLevel"] })}
                  className={`rounded-lg border px-3 py-1 text-sm ${draft.spiceLevel === n ? "border-[#E8552A] bg-[#E8552A]/10" : "border-neutral-200"}`}>
                  {n === 0 ? "—" : "🌶️".repeat(n)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Tags */}
        {menu.sections.diet && (
          <ChipGroup label="Dieta" options={menu.diet.defs.map((d) => ({ v: d.key, label: `${d.emoji} ${d.label}` }))}
            selected={draft.dietTags} onToggle={(v) => set({ dietTags: toggleArr(draft.dietTags, v) })} />
        )}
        {menu.sections.allergens && (
          <ChipGroup label="Alérgenos" options={menu.allergens.defs.map((a) => ({ v: a.key, label: `${a.emoji} ${a.label}` }))}
            selected={draft.allergens} onToggle={(v) => set({ allergens: toggleArr(draft.allergens, v) })} />
        )}
        {menu.sections.badges && (
          <ChipGroup label="Badges" options={menu.badges.defs.map((b) => ({ v: b.key, label: `${b.emoji} ${b.label}` }))}
            selected={draft.badges} onToggle={(v) => set({ badges: toggleArr(draft.badges, v) })} />
        )}

        {/* Combos / extras (upsell) */}
        <div className="mt-4 rounded-xl bg-amber-50 p-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">🍟 Combos y extras</p>
            <button type="button" onClick={addUpsell} className="text-xs font-semibold text-[#E8552A]">
              + Agregar opción
            </button>
          </div>
          <p className="mt-0.5 text-[11px] text-neutral-500">
            Ofrece mejorar este producto al momento de pedirlo (ej. "Hazlo combo" con papas y refresco).
            Sube tu ticket promedio.
          </p>

          {upsells.length === 0 && (
            <p className="mt-2 text-[11px] text-neutral-400">Sin opciones todavía.</p>
          )}

          {upsells.map((o, i) => {
            const sug = suggestedPrice(o.productIds);
            return (
              <div key={o.id} className="mt-2 rounded-xl border border-amber-200 bg-white p-2.5">
                <div className="flex items-center gap-2">
                  <input
                    value={o.name.es}
                    onChange={(e) => updateUpsell(i, { name: { ...o.name, es: e.target.value } })}
                    placeholder="Nombre, ej. Hazlo combo"
                    className="min-w-0 flex-1 rounded-lg border border-neutral-200 px-2 py-1.5 text-sm"
                  />
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-neutral-400">+{currency}</span>
                    <input
                      type="number"
                      value={o.price}
                      onChange={(e) => updateUpsell(i, { price: Number(e.target.value) })}
                      onFocus={(e) => { const t = e.target; setTimeout(() => t.select(), 0); }}
                      className="w-20 rounded-lg border border-neutral-200 px-2 py-1.5 text-sm"
                    />
                  </div>
                  <button type="button" onClick={() => removeUpsell(i)} className="text-neutral-300 hover:text-red-500" title="Quitar opción">🗑</button>
                </div>

                <p className="mt-2 text-[11px] font-semibold text-neutral-500">Incluye estos productos:</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {allProducts.length === 0 && (
                    <span className="text-[11px] text-neutral-400">Agrega más productos para combinarlos.</span>
                  )}
                  {allProducts.map((p) => {
                    const on = o.productIds.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => toggleUpsellProduct(i, p.id)}
                        className={`rounded-full border px-2 py-0.5 text-[11px] ${on ? "border-[#E8552A] bg-[#E8552A]/10 text-[#E8552A]" : "border-neutral-200 text-neutral-500"}`}
                      >
                        {on ? "✓ " : ""}{p.label}
                      </button>
                    );
                  })}
                </div>

                {o.productIds.length > 0 && (
                  <p className="mt-1.5 text-[11px] text-neutral-400">
                    Suma de incluidos: {formatMoney(sug, currency)}.{" "}
                    {o.price !== sug && (
                      <button type="button" onClick={() => updateUpsell(i, { price: sug })} className="font-semibold text-[#E8552A]">
                        Usar {formatMoney(sug, currency)}
                      </button>
                    )}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Complementos / modifier groups */}
        <div className="mt-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">🧩 Complementos</p>
            <button type="button" onClick={addGroup}
              className="rounded-lg bg-neutral-100 px-3 py-1 text-xs font-semibold text-neutral-700 hover:bg-neutral-200">
              + Agregar grupo
            </button>
          </div>
          <div className="mt-2 space-y-4">
            {modifierGroups.map((g, gi) => (
              <div key={g.id} className="rounded-xl border border-neutral-200 p-3">
                <div className="flex items-center gap-2">
                  <input
                    value={g.name.es}
                    onChange={(e) => updateGroup(gi, { name: { ...g.name, es: e.target.value } })}
                    placeholder="Nombre del grupo (ej. Bebida, Tamaño)"
                    className="flex-1 rounded-lg border border-neutral-200 px-3 py-1.5 text-sm"
                  />
                  <button type="button" onClick={() => removeGroup(gi)} className="text-neutral-400 hover:text-red-500">✕</button>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-neutral-600">
                  <label className="flex items-center gap-1">
                    <input type="checkbox" checked={g.required}
                      onChange={(e) => updateGroup(gi, { required: e.target.checked })} />
                    Obligatorio
                  </label>
                  <label className="flex items-center gap-1">
                    Mín:
                    <input type="number" min={0} max={g.max} value={g.min}
                      onChange={(e) => updateGroup(gi, { min: parseInt(e.target.value) || 0 })}
                      className="w-12 rounded border border-neutral-200 px-1 py-0.5 text-center" />
                  </label>
                  <label className="flex items-center gap-1">
                    Máx:
                    <input type="number" min={1} value={g.max}
                      onChange={(e) => updateGroup(gi, { max: parseInt(e.target.value) || 1 })}
                      className="w-12 rounded border border-neutral-200 px-1 py-0.5 text-center" />
                  </label>
                </div>
                <div className="mt-2 space-y-1.5">
                  {g.options.map((opt, oi) => (
                    <div key={opt.id} className="flex items-center gap-2">
                      <input
                        value={opt.name.es}
                        onChange={(e) => updateOption(gi, oi, { name: { ...opt.name, es: e.target.value } })}
                        placeholder="Nombre de la opción"
                        className="flex-1 rounded-lg border border-neutral-200 px-2.5 py-1 text-sm"
                      />
                      <div className="flex flex-col items-center">
                        <span className="text-[9px] font-semibold text-neutral-400 mb-0.5">Costo extra</span>
                        <div className="flex items-center rounded-lg border border-neutral-200 overflow-hidden w-24">
                          <span className="bg-neutral-50 px-1.5 text-xs text-neutral-400 border-r border-neutral-200 select-none">+$</span>
                          <input
                            type="number" min={0} step={0.5} value={opt.price ?? 0}
                            onChange={(e) => updateOption(gi, oi, { price: parseFloat(e.target.value) || 0 })}
                            className="w-full px-1.5 py-1 text-sm outline-none bg-white"
                          />
                        </div>
                      </div>
                      <button type="button" onClick={() => removeOption(gi, oi)} className="text-neutral-300 hover:text-red-500">✕</button>
                    </div>
                  ))}
                  <button type="button" onClick={() => addOption(gi)}
                    className="mt-1 text-xs font-semibold text-[#E8552A] hover:underline">
                    + opción
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Inventory link */}
        <div className="mt-4 rounded-xl border border-neutral-100 bg-neutral-50 p-4 space-y-3">
          <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide">📦 Inventario (opcional)</p>
          <p className="text-xs text-neutral-400">Si vinculas este platillo, se descontará del inventario cada vez que se ordene.</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-neutral-500 mb-1">Ingrediente del inventario</label>
              <select
                value={draft.inventoryItemId ?? ""}
                onChange={(e) => set({ inventoryItemId: e.target.value || null })}
                className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#E8552A]"
              >
                <option value="">— Sin vincular —</option>
                {invItems.map((i) => (
                  <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-neutral-500 mb-1">Cantidad por porción</label>
              <input
                type="number" min="0.01" step="0.01"
                value={draft.inventoryQty ?? 1}
                onChange={(e) => set({ inventoryQty: parseFloat(e.target.value) || 1 })}
                disabled={!draft.inventoryItemId}
                className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#E8552A] disabled:opacity-40"
              />
            </div>
          </div>
          {draft.inventoryItemId && (
            <p className="text-xs text-emerald-600">✓ Se descontarán <strong>{draft.inventoryQty ?? 1}</strong> {invItems.find(i => i.id === draft.inventoryItemId)?.unit ?? "unidades"} al ordenar este platillo.</p>
          )}
        </div>

        <div className="mt-4 flex gap-2">
          <button onClick={onClose} className="flex-1 rounded-xl border border-neutral-200 py-2.5 text-sm">Cancelar</button>
          <button onClick={save} disabled={saving} className="flex-1 rounded-xl bg-[#E8552A] py-2.5 text-sm font-semibold text-white disabled:opacity-50">
            {saving ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, textarea }: { label: string; value: string; onChange: (v: string) => void; textarea?: boolean }) {
  return (
    <label className="block text-xs text-neutral-500">
      {label}
      {textarea ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={2}
          className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm text-neutral-900" />
      ) : (
        <input value={value} onChange={(e) => onChange(e.target.value)}
          className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm text-neutral-900" />
      )}
    </label>
  );
}

function ChipGroup({ label, options, selected, onToggle }: {
  label: string; options: { v: string; label: string }[]; selected: string[]; onToggle: (v: string) => void;
}) {
  return (
    <div className="mt-3">
      <p className="text-xs text-neutral-500">{label}</p>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button key={o.v} onClick={() => onToggle(o.v)}
            className={`rounded-full border px-2.5 py-1 text-xs ${selected.includes(o.v) ? "border-[#E8552A] bg-[#E8552A]/10 text-[#E8552A]" : "border-neutral-200 text-neutral-500"}`}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
