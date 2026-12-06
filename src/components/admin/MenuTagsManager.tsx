"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Brand, TagDef } from "@/lib/types";
import { DEFAULT_DIET, DEFAULT_ALLERGENS, DEFAULT_BADGES } from "@/lib/tags";

type GroupKey = "diet" | "allergens" | "badges";
const GROUP_LABEL: Record<GroupKey, string> = { diet: "Dieta", allergens: "Alérgenos", badges: "Badges" };

function slug(label: string) {
  return (
    label.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") ||
    `tag_${Math.random().toString(36).slice(2, 7)}`
  );
}
const sameList = (a: TagDef[], b: TagDef[]) => JSON.stringify(a) === JSON.stringify(b);

export default function MenuTagsManager({ brand }: { brand: Brand }) {
  const router = useRouter();
  const cfg = brand.menuConfig ?? {};
  const [sections, setSections] = useState({
    spice: cfg.sections?.spice ?? true,
    diet: cfg.sections?.diet ?? true,
    allergens: cfg.sections?.allergens ?? true,
    badges: cfg.sections?.badges ?? true,
  });
  const [lists, setLists] = useState<Record<GroupKey, TagDef[]>>({
    diet: cfg.diet ?? DEFAULT_DIET,
    allergens: cfg.allergens ?? DEFAULT_ALLERGENS,
    badges: cfg.badges ?? DEFAULT_BADGES,
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const setList = (g: GroupKey, next: TagDef[]) => { setLists((cur) => ({ ...cur, [g]: next })); setSaved(false); };
  const toggleSection = (k: keyof typeof sections) => { setSections((s) => ({ ...s, [k]: !s[k] })); setSaved(false); };

  const updateItem = (g: GroupKey, i: number, patch: Partial<TagDef>) =>
    setList(g, lists[g].map((t, idx) => (idx === i ? { ...t, ...patch } : t)));
  const removeItem = (g: GroupKey, i: number) => setList(g, lists[g].filter((_, idx) => idx !== i));
  const addItem = (g: GroupKey) => setList(g, [...lists[g], { key: `tag_${Date.now().toString(36)}`, emoji: "🏷️", label: "" }]);

  async function save() {
    setSaving(true);
    try {
      const clean = (arr: TagDef[]) =>
        arr.filter((t) => t.label.trim()).map((t) => ({ key: t.key || slug(t.label), emoji: t.emoji || "🏷️", label: t.label.trim() }));
      const defaults: Record<GroupKey, TagDef[]> = { diet: DEFAULT_DIET, allergens: DEFAULT_ALLERGENS, badges: DEFAULT_BADGES };
      const forGroup = (g: GroupKey) => {
        const c = clean(lists[g]);
        // keep the built-in defaults (with translations) if untouched
        return sameList(c, defaults[g]) ? undefined : c;
      };
      await fetch("/api/admin/restaurant", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brand: {
            ...brand,
            menuConfig: {
              sections,
              diet: forGroup("diet"),
              allergens: forGroup("allergens"),
              badges: forGroup("badges"),
            },
          },
        }),
      });
      setSaved(true);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  const resetGroup = (g: GroupKey) => {
    const defaults: Record<GroupKey, TagDef[]> = { diet: DEFAULT_DIET, allergens: DEFAULT_ALLERGENS, badges: DEFAULT_BADGES };
    setList(g, defaults[g].map((t) => ({ ...t })));
  };

  const SectionToggle = ({ k, label }: { k: keyof typeof sections; label: string }) => (
    <button type="button" onClick={() => toggleSection(k)} className="flex items-center justify-between rounded-xl bg-neutral-50 px-3 py-2.5">
      <span className="text-sm font-medium text-neutral-700">{label}</span>
      <span className={`relative h-6 w-11 rounded-full transition-colors ${sections[k] ? "bg-emerald-500" : "bg-neutral-300"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${sections[k] ? "left-[22px]" : "left-0.5"}`} />
      </span>
    </button>
  );

  const GroupEditor = ({ g }: { g: GroupKey }) => (
    <div className={`rounded-2xl bg-white p-5 shadow-sm ${!sections[g] ? "opacity-60" : ""}`}>
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-neutral-700">{GROUP_LABEL[g]}</h2>
        <button type="button" onClick={() => resetGroup(g)} className="text-[11px] text-neutral-400 hover:text-neutral-700">Restaurar por defecto</button>
      </div>
      <div className="mt-2 space-y-2">
        {lists[g].map((t, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              value={t.emoji}
              onChange={(e) => updateItem(g, i, { emoji: e.target.value })}
              className="w-12 rounded-lg border border-neutral-200 px-2 py-2 text-center text-lg"
              maxLength={4}
            />
            <input
              value={t.label}
              onChange={(e) => updateItem(g, i, { label: e.target.value })}
              placeholder="Nombre (ej. Keto)"
              className="min-w-0 flex-1 rounded-lg border border-neutral-200 px-3 py-2 text-sm"
            />
            <button type="button" onClick={() => removeItem(g, i)} className="text-neutral-300 hover:text-red-500" title="Quitar">🗑</button>
          </div>
        ))}
        {lists[g].length === 0 && <p className="text-xs text-neutral-400">Sin opciones. Agrega una.</p>}
      </div>
      <button type="button" onClick={() => addItem(g)} className="mt-2 text-xs font-semibold text-[#E8552A]">+ Agregar opción</button>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="mb-1 text-sm font-bold text-neutral-700">Secciones en el producto y el menú</h2>
        <p className="mb-3 text-xs text-neutral-400">Activa o desactiva qué atributos se usan. Lo apagado desaparece del editor de productos y del menú del comensal.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <SectionToggle k="spice" label="🌶️ Nivel de picante" />
          <SectionToggle k="diet" label="🥗 Dieta" />
          <SectionToggle k="allergens" label="⚠️ Alérgenos" />
          <SectionToggle k="badges" label="🏅 Badges" />
        </div>
      </div>

      <p className="text-xs text-neutral-400">
        Edita las opciones de cada atributo (emoji + nombre). Puedes agregar, renombrar o quitar. Los nombres se muestran en español.
      </p>
      <GroupEditor g="diet" />
      <GroupEditor g="allergens" />
      <GroupEditor g="badges" />

      <div className="sticky bottom-0 flex items-center gap-3 rounded-2xl bg-white/90 p-3 shadow backdrop-blur">
        <button onClick={save} disabled={saving} className="rounded-xl bg-[#E8552A] px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
          {saving ? "Guardando…" : "Guardar cambios"}
        </button>
        {saved && <span className="text-sm text-emerald-600">✓ Guardado</span>}
      </div>
    </div>
  );
}
