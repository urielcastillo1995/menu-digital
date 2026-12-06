"use client";

import { useRef, useState } from "react";
import type { Locale } from "@/lib/types";
import { ui } from "@/lib/i18n";

interface Msg { role: "user" | "assistant"; content: string }

export default function Chatbot({
  slug, locale, enabled,
}: {
  slug: string;
  locale: Locale;
  enabled: boolean;
}) {
  const T = ui(locale);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([{ role: "assistant", content: T.aiGreeting }]);
  const scrollRef = useRef<HTMLDivElement>(null);

  if (!enabled) return null;

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    const next = [...msgs, { role: "user" as const, content: text }];
    setMsgs(next);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, locale, messages: next.slice(-8) }),
      });
      const data = await res.json();
      setMsgs((m) => [...m, { role: "assistant", content: data.reply ?? "…" }]);
    } catch {
      setMsgs((m) => [...m, { role: "assistant", content: "⚠️ Error" }]);
    } finally {
      setLoading(false);
      setTimeout(() => scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight), 50);
    }
  }

  return (
    <>
      {/* FAB */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-24 right-4 z-30 grid h-14 w-14 place-items-center rounded-full bg-brand text-2xl shadow-lg"
        style={{ color: "var(--brand-fg)" }}
        aria-label={T.askAI}
      >
        💬
      </button>

      {open && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center">
          <div className="flex h-[80vh] w-full max-w-md flex-col rounded-t-3xl bg-white sm:rounded-3xl">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-brand/10 text-lg">🤖</span>
                <span className="font-semibold">{T.askAI}</span>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="text-neutral-400">✕</button>
            </div>

            <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-4">
              {msgs.map((m, i) => (
                <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
                      m.role === "user" ? "bg-brand text-brand-fg" : "bg-neutral-100 text-neutral-800"
                    }`}
                    style={m.role === "user" ? { color: "var(--brand-fg)" } : undefined}
                  >
                    {m.content}
                  </div>
                </div>
              ))}
              {loading && <div className="text-sm text-neutral-400">…</div>}
            </div>

            <div className="flex gap-2 border-t p-3">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && send()}
                placeholder={T.aiPlaceholder}
                className="flex-1 rounded-full border border-neutral-200 px-4 py-2 text-sm outline-none focus:border-brand"
              />
              <button
                type="button"
                onClick={send}
                disabled={loading}
                className="rounded-full bg-brand px-4 py-2 text-sm font-semibold disabled:opacity-50"
                style={{ color: "var(--brand-fg)" }}
              >
                {T.send}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
