"use client";

import { useRef, useState } from "react";
import type { Locale } from "@/lib/types";
import { ui } from "@/lib/i18n";

interface Msg { role: "user" | "assistant"; content: string }

export default function Chatbot({
  slug, locale, enabled, whatsapp,
}: {
  slug: string;
  locale: Locale;
  enabled: boolean;
  whatsapp?: string;
}) {
  const T = ui(locale);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([{ role: "assistant", content: T.aiGreeting }]);
  const scrollRef = useRef<HTMLDivElement>(null);

  if (!enabled && !whatsapp) return null;

  // If restaurant has WhatsApp configured, show WA button instead of chatbot
  if (whatsapp) {
    const number = whatsapp.replace(/\D/g, "");
    const msg = encodeURIComponent("Hola, tengo una pregunta sobre mi pedido 😊");
    return (
      <a
        href={`https://wa.me/${number}?text=${msg}`}
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-24 right-4 z-30 grid h-14 w-14 place-items-center rounded-full shadow-lg"
        style={{ background: "#25D366" }}
        aria-label="Contactar por WhatsApp"
      >
        <svg viewBox="0 0 24 24" className="h-7 w-7 fill-white">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
        </svg>
      </a>
    );
  }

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
