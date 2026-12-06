"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

interface Table { id: string; label: string; code: string }

export default function QrCodes({ slug, tables: initialTables }: { slug: string; tables: Table[] }) {
  const [origin, setOrigin] = useState("");
  const [tables, setTables] = useState<Table[]>(initialTables);
  const [qrs, setQrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  // (Re)generate QR images whenever the table list / labels change.
  useEffect(() => {
    const o = window.location.origin;
    setOrigin(o);
    const mesaOf = (t: Table) => (t.label.match(/\d+/)?.[0]) ?? t.code;
    const targets: { key: string; url: string }[] = [
      { key: "__general", url: `${o}/r/${slug}` },
      ...tables.map((t) => ({ key: t.id, url: `${o}/r/${slug}?mesa=${encodeURIComponent(mesaOf(t))}` })),
    ];
    Promise.all(
      targets.map(async (t) => [t.key, await QRCode.toDataURL(t.url, { width: 600, margin: 1 })] as const)
    ).then((entries) => setQrs(Object.fromEntries(entries)));
  }, [slug, tables]);

  function nextLabel(): string {
    const nums = tables
      .map((t) => Number(t.label.match(/\d+/)?.[0]))
      .filter((n) => !isNaN(n));
    const next = (nums.length ? Math.max(...nums) : 0) + 1;
    return `Mesa ${next}`;
  }

  async function addTable() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/tables", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: nextLabel() }),
      });
      const data = await res.json();
      if (data.table) setTables((cur) => [...cur, data.table]);
    } finally {
      setBusy(false);
    }
  }

  function renameLocal(id: string, label: string) {
    setTables((cur) => cur.map((t) => (t.id === id ? { ...t, label } : t)));
  }

  async function persistRename(id: string, label: string) {
    const clean = label.trim();
    if (!clean) return;
    await fetch("/api/admin/tables", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, label: clean }),
    });
  }

  async function removeTable(id: string, label: string) {
    if (!confirm(`¿Quitar "${label}"? El QR de esa mesa dejará de funcionar.`)) return;
    setTables((cur) => cur.filter((t) => t.id !== id));
    await fetch("/api/admin/tables", {
      method: "DELETE", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
  }

  function download(key: string, label: string) {
    const data = qrs[key];
    if (!data) return;
    const a = document.createElement("a");
    a.href = data;
    a.download = `qr-${slug}-${label}.png`.replace(/\s+/g, "-").toLowerCase();
    a.click();
  }

  const qrImg = (key: string, alt: string) =>
    qrs[key] ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={qrs[key]} alt={alt} className="h-36 w-36" />
    ) : (
      <div className="h-36 w-36 animate-pulse rounded bg-neutral-100" />
    );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-neutral-500">{tables.length} mesa{tables.length === 1 ? "" : "s"}</p>
        <button
          onClick={addTable}
          disabled={busy}
          className="rounded-full bg-[#E8552A] px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          + Agregar mesa
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {/* General QR (not a table) */}
        <div className="flex flex-col items-center rounded-2xl bg-white p-4 shadow-sm">
          {qrImg("__general", "Menú general")}
          <p className="mt-2 text-sm font-semibold">Menú general</p>
          <p className="max-w-[12rem] truncate text-[11px] text-neutral-400">{origin}/r/{slug}</p>
          <button onClick={() => download("__general", "menu-general")} disabled={!qrs["__general"]}
            className="mt-2 rounded-full bg-[#E8552A] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
            Descargar PNG
          </button>
        </div>

        {/* One editable card per table */}
        {tables.map((t) => {
          const num = (t.label.match(/\d+/)?.[0]) ?? t.code;
          return (
            <div key={t.id} className="flex flex-col items-center rounded-2xl bg-white p-4 shadow-sm">
              {qrImg(t.id, t.label)}
              <input
                value={t.label}
                onChange={(e) => renameLocal(t.id, e.target.value)}
                onBlur={(e) => persistRename(t.id, e.target.value)}
                className="mt-2 w-full rounded-lg border border-neutral-200 px-2 py-1 text-center text-sm font-semibold focus:border-[#E8552A] focus:outline-none"
                title="Renombrar mesa"
              />
              <p className="text-[11px] text-neutral-400">?mesa={num}</p>
              <div className="mt-2 flex gap-1.5">
                <button onClick={() => download(t.id, t.label)} disabled={!qrs[t.id]}
                  className="rounded-full bg-[#E8552A] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                  PNG
                </button>
                <button onClick={() => removeTable(t.id, t.label)}
                  className="rounded-full border border-neutral-200 px-3 py-1.5 text-xs text-neutral-500 hover:border-red-300 hover:text-red-500">
                  Quitar
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {tables.length === 0 && (
        <p className="rounded-2xl bg-white p-6 text-center text-sm text-neutral-400">
          Aún no tienes mesas. Agrega la primera para generar su QR.
        </p>
      )}
    </div>
  );
}
