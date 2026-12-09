"use client";

import { useState } from "react";

interface P { id: string; name: string; suggest: boolean }

export default function CheckoutSuggestionsPicker({ products }: { products: P[] }) {
  const [items, setItems] = useState<P[]>(products);
  const [saving, setSaving] = useState<string | null>(null);

  async function toggle(p: P) {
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
      // revert on failure
      setItems((cur) => cur.map((x) => (x.id === p.id ? { ...x, suggest: !next } : x)));
    } finally {
      setSaving(null);
    }
  }

  const chosen = items.filter((p) => p.suggest).length;

  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm">
      <h2 className="mb-1 text-sm font-bold text-neutral-700">🍰 Sugerencias al pagar</h2>
      <p className="mb-3 text-xs text-neutral-400">
        Elige qué productos ofrecer cuando el comensal pide la cuenta (ideal para postres o antojos).
        Toca para seleccionar; aparecerán en la ventanita "¿No te vayas sin probar…?".
      </p>
      {items.length === 0 ? (
        <p className="text-sm text-neutral-400">Aún no tienes productos.</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {items.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => toggle(p)}
              disabled={saving === p.id}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                p.suggest ? "border-[#E8552A] bg-[#E8552A]/10 text-[#E8552A]" : "border-neutral-200 text-neutral-600"
              }`}
            >
              {p.suggest ? "✓ " : ""}{p.name}
            </button>
          ))}
        </div>
      )}
      <p className="mt-2 text-[11px] text-neutral-400">
        {chosen === 0 ? "Ninguno seleccionado — no se mostrará ninguna sugerencia." : `${chosen} seleccionado${chosen === 1 ? "" : "s"}.`}
      </p>
    </div>
  );
}
