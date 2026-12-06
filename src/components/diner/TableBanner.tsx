"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTableSession } from "./table-session";

export default function TableBanner({ slug, mesa }: { slug: string; mesa: string }) {
  const ts = useTableSession(slug, mesa);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [party, setParty] = useState(2);
  const [saving, setSaving] = useState(false);

  const hasOpenSession = ts.existing?.status === "open";

  // Returning to a table whose previous session was already paid/closed:
  // forget it so scanning starts a brand-new table automatically.
  useEffect(() => {
    if (ts.session?.status === "closed") ts.leave();
  }, [ts.session?.status, ts.leave]);

  // Auto-open the join modal the first time, once we know the session state.
  useEffect(() => {
    if (!ts.loading && !ts.joined) setOpen(true);
  }, [ts.loading, ts.joined]);

  if (!ts.enabled) return null;

  const defaultName = `Comensal ${(ts.existing?.participants.length ?? 0) + 1}`;

  async function submit() {
    if (saving) return;
    setSaving(true);
    try {
      await ts.join(name.trim() || defaultName, hasOpenSession ? 1 : party);
      setOpen(false);
    } finally {
      setSaving(false);
    }
  }

  const readyCount = ts.session?.participants.filter((p) => p.ready).length ?? 0;
  const joinedCount = ts.session?.participants.length ?? 0;

  return (
    <>
      {/* Banner — prominent solid bar so the diner clearly sees they're at a table */}
      <div className="sticky top-0 z-30 px-3 pt-3">
        {ts.joined ? (
          <Link
            href={`/r/${slug}/mesa?mesa=${encodeURIComponent(mesa)}`}
            className="flex items-center justify-between gap-2 rounded-2xl bg-brand px-4 py-3 shadow-md"
            style={{ color: "var(--brand-fg)" }}
          >
            <span className="text-base font-extrabold">🍽️ Estás en la Mesa {mesa}</span>
            <span className="shrink-0 rounded-full bg-black/15 px-3 py-1 text-xs font-bold">
              {joinedCount}/{ts.session?.partySize} · Ver mi mesa →
            </span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex w-full items-center justify-between gap-2 rounded-2xl bg-brand px-4 py-3 shadow-md"
            style={{ color: "var(--brand-fg)" }}
          >
            <span className="text-base font-extrabold">🍽️ Estás en la Mesa {mesa}</span>
            <span className="shrink-0 rounded-full bg-black/15 px-3 py-1 text-xs font-bold">Unirme para pedir →</span>
          </button>
        )}
      </div>

      {/* Join modal */}
      {open && !ts.joined && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center">
          <div className="w-full max-w-sm rounded-t-3xl bg-white p-5 sm:rounded-3xl">
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-lg font-bold">Mesa {mesa}</h2>
              <button onClick={() => setOpen(false)} className="text-sm text-neutral-400">Ver menú</button>
            </div>
            <p className="mb-4 text-sm text-neutral-500">
              {hasOpenSession
                ? "Ya hay personas pidiendo en esta mesa. Pon tu nombre para unirte."
                : "Pide en grupo: cada quien arma su pedido y se envían juntos."}
            </p>

            <label className="block text-xs font-semibold text-neutral-500">
              Tu nombre <span className="font-normal text-neutral-400">(opcional)</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={`Ej. Luis — o déjalo como "${defaultName}"`}
                autoFocus
                className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm"
              />
            </label>
            <p className="mt-1 text-[11px] text-neutral-400">
              💡 Podrás pedir también por otras personas de la mesa (abuelos, niños…).
            </p>

            {!hasOpenSession && (
              <label className="mt-3 block text-xs font-semibold text-neutral-500">
                ¿Cuántas personas hay en la mesa?
                <div className="mt-1 flex items-center gap-3">
                  <button type="button" onClick={() => setParty((n) => Math.max(1, n - 1))}
                    className="h-10 w-10 rounded-xl border border-neutral-200 text-lg">−</button>
                  <span className="w-10 text-center text-lg font-bold">{party}</span>
                  <button type="button" onClick={() => setParty((n) => Math.min(20, n + 1))}
                    className="h-10 w-10 rounded-xl border border-neutral-200 text-lg">+</button>
                  <span className="text-xs text-neutral-400">contándote a ti</span>
                </div>
              </label>
            )}

            <button
              onClick={submit}
              disabled={saving}
              className="mt-5 w-full rounded-2xl bg-brand py-3 text-sm font-bold disabled:opacity-50"
              style={{ color: "var(--brand-fg)" }}
            >
              {saving ? "…" : hasOpenSession ? "Unirme a la mesa" : "Comenzar pedido de la mesa"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
