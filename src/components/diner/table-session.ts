"use client";

// Hook for the shared-table session (join, live polling, rounds, bill).
import { useCallback, useEffect, useRef, useState } from "react";
import type { TableSession, TableParticipant, TableItem } from "@/lib/types";

interface Stored { sessionId: string; participantId: string }

const key = (slug: string, mesa: string) => `mesa:session:${slug}:${mesa}`;

function readStored(slug: string, mesa: string): Stored | null {
  try {
    const raw = localStorage.getItem(key(slug, mesa));
    return raw ? (JSON.parse(raw) as Stored) : null;
  } catch { return null; }
}
function writeStored(slug: string, mesa: string, v: Stored) {
  try { localStorage.setItem(key(slug, mesa), JSON.stringify(v)); } catch { /* ignore */ }
}
function clearStored(slug: string, mesa: string) {
  try { localStorage.removeItem(key(slug, mesa)); } catch { /* ignore */ }
}

async function getJson(url: string) {
  try { const r = await fetch(url); return r.ok ? await r.json() : null; } catch { return null; }
}
async function postJson(body: unknown) {
  try {
    const r = await fetch("/api/table/session", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

export function useTableSession(slug: string, mesa?: string) {
  const enabled = Boolean(mesa);
  const [session, setSession] = useState<TableSession | null>(null);
  const [stored, setStored] = useState<Stored | null>(null);
  const [existing, setExisting] = useState<TableSession | null>(null);
  const [loading, setLoading] = useState(enabled);
  const storedRef = useRef<Stored | null>(null);

  // Initial load
  useEffect(() => {
    if (!enabled || !mesa) { setLoading(false); return; }
    const s = readStored(slug, mesa);
    storedRef.current = s;
    setStored(s);
    (async () => {
      if (s) {
        const res = await getJson(`/api/table/session?sessionId=${s.sessionId}`);
        if (res?.session) setSession(res.session);
        else { clearStored(slug, mesa); storedRef.current = null; setStored(null); }
      } else {
        const res = await getJson(`/api/table/session?slug=${encodeURIComponent(slug)}&mesa=${encodeURIComponent(mesa)}`);
        const sess = res?.session ?? null;
        // "Resume as me": the reservation link carries ?me=<participantId>. If that
        // participant is in the open session, adopt it so this device continues as
        // the same person (no name prompt, their pre-order is theirs).
        let adopted = false;
        try {
          const me = new URLSearchParams(window.location.search).get("me");
          if (me && sess && (sess.participants ?? []).some((p: TableParticipant) => p.id === me)) {
            const st: Stored = { sessionId: sess.id, participantId: me };
            writeStored(slug, mesa, st);
            storedRef.current = st; setStored(st); setSession(sess);
            adopted = true;
          }
        } catch { /* ignore */ }
        if (!adopted) setExisting(sess);
      }
      setLoading(false);
    })();
  }, [enabled, slug, mesa]);

  // Live polling
  useEffect(() => {
    if (!enabled || !mesa) return;
    const iv = setInterval(async () => {
      const s = storedRef.current;
      if (s) {
        const res = await getJson(`/api/table/session?sessionId=${s.sessionId}`);
        if (res?.session) setSession(res.session);
      } else {
        const res = await getJson(`/api/table/session?slug=${encodeURIComponent(slug)}&mesa=${encodeURIComponent(mesa)}`);
        setExisting(res?.session ?? null);
      }
    }, 4000);
    return () => clearInterval(iv);
  }, [enabled, slug, mesa]);

  const join = useCallback(async (name: string, partySize: number) => {
    if (!mesa) return null;
    const res = await postJson({ action: "join", slug, mesa, name, partySize });
    if (res?.session && res?.participantId) {
      const st: Stored = { sessionId: res.sessionId, participantId: res.participantId };
      writeStored(slug, mesa, st);
      storedRef.current = st;
      setStored(st);
      setSession(res.session);
    }
    return (res?.session as TableSession) ?? null;
  }, [slug, mesa]);

  const submitMine = useCallback(async (items: TableItem[], ready = true) => {
    const s = storedRef.current;
    if (!s) return null;
    const res = await postJson({ action: "update", sessionId: s.sessionId, participantId: s.participantId, items, ready });
    if (res?.session) setSession(res.session);
    return (res?.session as TableSession) ?? null;
  }, []);

  const finalize = useCallback(async () => {
    const s = storedRef.current;
    if (!s) return null;
    const res = await postJson({ action: "finalize", sessionId: s.sessionId });
    if (res?.session) setSession(res.session);
    return (res?.session as TableSession) ?? null;
  }, []);

  const requestBill = useCallback(async () => {
    const s = storedRef.current;
    if (!s) return null;
    const res = await postJson({ action: "close", sessionId: s.sessionId });
    if (res?.session) setSession(res.session);
    return (res?.session as TableSession) ?? null;
  }, []);

  // When a round is sent to the kitchen, clear this device's cart for the next round.
  // Only act once we actually have a session: the null -> loaded transition is NOT a new round.
  const roundsRef = useRef<number | null>(null);
  useEffect(() => {
    if (!session) return;
    const n = session.orderIds?.length ?? 0;
    if (roundsRef.current !== null && n > roundsRef.current && mesa) {
      try {
        localStorage.removeItem(`mesa:cart:${slug}`);
        window.dispatchEvent(new CustomEvent(`mesa:cart:update:${slug}`));
      } catch { /* ignore */ }
    }
    roundsRef.current = n;
  }, [session, slug, mesa]);

  const leave = useCallback(() => {
    if (mesa) clearStored(slug, mesa);
    storedRef.current = null;
    setStored(null);
    setSession(null);
  }, [slug, mesa]);

  const me: TableParticipant | null =
    session && stored ? (session.participants.find((p) => p.id === stored.participantId) ?? null) : null;
  const joined = Boolean(stored && me);

  return { enabled, loading, session, me, joined, existing, join, submitMine, finalize, requestBill, leave };
}
