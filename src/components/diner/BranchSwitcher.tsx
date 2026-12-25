"use client";

import { useState } from "react";

interface Branch {
  id: string;
  name: string;
  slug: string;
  address?: string;
}

interface Props {
  currentName: string;
  branches: Branch[];
  isOpen: boolean;
}

export default function BranchSwitcher({ currentName, branches, isOpen }: Props) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  if (branches.length === 0) return null;

  function goTo(slug: string) {
    setSelected(slug);
    window.location.href = `/r/${slug}`;
  }

  return (
    <>
      {/* Botón inline bajo el nombre del restaurante */}
      <div className="flex items-center gap-2 flex-wrap justify-center">
        <span className="text-sm text-neutral-500">
          {currentName}
        </span>
        <span className="text-neutral-300">·</span>
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-1 text-sm font-semibold text-orange-500 hover:text-orange-600 transition-colors"
        >
          Cambiar sucursal
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M7 17L17 7M17 7H7M17 7V17"/>
          </svg>
        </button>
      </div>

      {/* Modal */}
      {open && (
        <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-4" onClick={() => setOpen(false)}>
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />

          {/* Sheet */}
          <div
            className="relative w-full max-w-sm rounded-3xl bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 pt-5 pb-3">
              <h2 className="text-lg font-black text-neutral-800">Sucursales Disponibles</h2>
              <button
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-100 text-neutral-500 hover:bg-neutral-200"
              >
                ✕
              </button>
            </div>

            {/* Sucursal actual */}
            <div className="px-4 pb-2">
              <div className="rounded-2xl border-2 border-orange-400 bg-orange-50 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <p className="font-bold text-orange-600">{currentName}</p>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span className={`h-2 w-2 rounded-full ${isOpen ? "bg-emerald-500" : "bg-red-400"}`} />
                      <span className={`text-sm font-semibold ${isOpen ? "text-emerald-600" : "text-red-500"}`}>
                        {isOpen ? "Abierto" : "Cerrado"}
                      </span>
                    </div>
                  </div>
                  <div className="mt-0.5 h-5 w-5 rounded-full border-[6px] border-orange-500 bg-white" />
                </div>
              </div>
            </div>

            {/* Otras sucursales */}
            <div className="px-4 pb-2 space-y-2">
              {branches.map((b) => (
                <button
                  key={b.id}
                  onClick={() => goTo(b.slug)}
                  disabled={selected === b.slug}
                  className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-left hover:border-neutral-300 hover:bg-white transition disabled:opacity-60"
                >
                  <p className="font-semibold text-neutral-700">{b.name}</p>
                  {b.address && <p className="mt-0.5 text-xs text-neutral-400 line-clamp-2">{b.address}</p>}
                  {selected === b.slug && (
                    <p className="mt-1 text-xs text-orange-500 font-medium">Redirigiendo…</p>
                  )}
                </button>
              ))}
            </div>

            {/* CTA */}
            <div className="px-4 pb-5 pt-2">
              <button
                onClick={() => setOpen(false)}
                className="w-full rounded-2xl bg-neutral-100 py-3 text-sm font-semibold text-neutral-600 hover:bg-neutral-200 transition"
              >
                Permanecer aquí
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
