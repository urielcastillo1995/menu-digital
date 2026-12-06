"use client";

import { useCallback, useEffect, useState } from "react";

interface ActiveSession {
  id: string;
  mesa: string;
  label?: string;
  partySize: number;
  people: number;
  rounds: number;
  hasItems: boolean;
  createdAt: string;
}

export default function ActiveTables() {
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [closing, setClosing] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/table-sessions");
      if (res.ok) {
        const data = await res.json();
        setSessions(data.sessions ?? []);
      }
    } catch { /* ignore */ } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
    const iv = setInterval(load, 6000);
    return () => clearInterval(iv);
  }, [load]);

  async function closeTable(s: ActiveSession) {
    const msg = s.hasItems
      ? `¿Cerrar la ${labelFor(s)}? Se liberará para que otras personas la usen. Los pedidos ya enviados a cocina se conservan.`
      : `¿Cerrar la ${labelFor(s)}? Nadie ha pedido; se liberará para el siguiente grupo.`;
    if (!confirm(msg)) return;
    setClosing(s.id);
    try {
      await fetch("/api/admin/table-sessions", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: s.id }),
      });
      setSessions((cur) => cur.filter((x) => x.id !== s.id));
    } finally {
      setClosing(null);
    }
  }

  const labelFor = (s: ActiveSession) =>
    s.label ?? (/^\d+$/.test(s.mesa) ? `Mesa ${s.mesa}` : s.mesa);

  const visible = sessions; // the API already filters to real tables

  if (!loaded && visible.length === 0) return null;

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-neutral-700">🟢 Mesas abiertas ahora</h2>
        <span className="text-xs text-neutral-400">{visible.length}</span>
      </div>
      {visible.length === 0 ? (
        <p className="mt-2 text-sm text-neutral-400">Ninguna mesa activa en este momento.</p>
      ) : (
        <ul className="mt-2 divide-y">
          {visible.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-2 py-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{labelFor(s)}</p>
                <p className="text-xs text-neutral-500">
                  {s.people}/{s.partySize} personas
                  {s.rounds > 0 ? ` · ${s.rounds} ronda${s.rounds === 1 ? "" : "s"}` : s.hasItems ? " · pidiendo…" : " · sin pedir aún"}
                </p>
              </div>
              <button
                onClick={() => closeTable(s)}
                disabled={closing === s.id}
                className="shrink-0 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-semibold text-neutral-600 hover:border-red-300 hover:text-red-600 disabled:opacity-50"
              >
                {closing === s.id ? "…" : "Cerrar mesa"}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-[11px] text-neutral-400">
        Cerrar una mesa la libera: el siguiente grupo que escanee el QR empieza una cuenta nueva.
      </p>
    </div>
  );
}
