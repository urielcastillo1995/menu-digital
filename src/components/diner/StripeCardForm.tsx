"use client";

import { useEffect, useRef, useState } from "react";

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window { Stripe?: any }
}

async function ensureSdk(): Promise<boolean> {
  if (window.Stripe) return true;
  return new Promise<boolean>((resolve) => {
    const existing = document.querySelector('script[src="https://js.stripe.com/v3/"]') as HTMLScriptElement | null;
    if (existing) {
      if (window.Stripe) return resolve(true);
      existing.addEventListener("load", () => resolve(Boolean(window.Stripe)));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const s = document.createElement("script");
    s.src = "https://js.stripe.com/v3/";
    s.onload = () => resolve(Boolean(window.Stripe));
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

/**
 * Embedded Stripe card form (Payment Element), shown in a modal. Card data goes
 * straight to Stripe; our server only sees the confirmed PaymentIntent id.
 */
export default function StripeCardForm({ publishableKey, createIntent, onPaid, onClose }: {
  publishableKey: string;
  createIntent: () => Promise<{ clientSecret: string; intentId: string } | null>;
  onPaid: (intentId: string) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}) {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [msg, setMsg] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const stripeRef = useRef<any>(null);
  const elementsRef = useRef<any>(null);
  const intentIdRef = useRef<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      const ok = await ensureSdk();
      if (!ok || !window.Stripe) { setStatus("error"); setMsg("No se pudo cargar el formulario de pago."); return; }
      const intent = await createIntent();
      if (!intent?.clientSecret) { setStatus("error"); setMsg("No se pudo iniciar el pago. Revisa la configuración de Stripe."); return; }
      intentIdRef.current = intent.intentId;
      try {
        const stripe = window.Stripe(publishableKey);
        const elements = stripe.elements({ clientSecret: intent.clientSecret });
        const paymentElement = elements.create("payment");
        paymentElement.mount("#stripePaymentElement");
        stripeRef.current = stripe;
        elementsRef.current = elements;
        setStatus("ready");
      } catch {
        setStatus("error"); setMsg("No se pudo iniciar el formulario de pago.");
      }
    })();
  }, [publishableKey, createIntent]);

  async function pay() {
    if (paying || !stripeRef.current || !elementsRef.current) return;
    setPaying(true);
    setMsg(null);
    try {
      const { error, paymentIntent } = await stripeRef.current.confirmPayment({
        elements: elementsRef.current,
        redirect: "if_required",
      });
      if (error) { setMsg(error.message || "No se pudo procesar el pago."); setPaying(false); return; }
      if (paymentIntent?.status === "succeeded" && intentIdRef.current) {
        const res = await onPaid(intentIdRef.current);
        if (!res.ok) { setMsg(res.error || "El pago se hizo pero no se pudo crear el pedido."); setPaying(false); }
        // on success the parent navigates away
      } else {
        setMsg("El pago no se completó. Intenta de nuevo.");
        setPaying(false);
      }
    } catch (e) {
      setMsg("Error al procesar el pago."); setPaying(false); void e;
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div className="w-full max-w-md rounded-t-3xl bg-white p-4 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold">Pagar con tarjeta</h2>
          <button onClick={onClose} className="text-neutral-400">✕</button>
        </div>
        {status === "loading" && <p className="py-6 text-center text-sm text-neutral-400">Cargando formulario seguro…</p>}
        <div id="stripePaymentElement" />
        {status === "ready" && (
          <button onClick={pay} disabled={paying}
            className="mt-4 w-full rounded-2xl bg-brand py-3 text-base font-bold disabled:opacity-50" style={{ color: "#fff" }}>
            {paying ? "Procesando…" : "🔒 Pagar"}
          </button>
        )}
        {msg && <p className="mt-2 text-center text-xs text-red-500">{msg}</p>}
        <p className="mt-3 text-center text-[11px] text-neutral-400">Pago seguro procesado por Stripe. Tus datos no se guardan en el restaurante.</p>
      </div>
    </div>
  );
}
