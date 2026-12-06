"use client";

import { useEffect, useRef, useState } from "react";

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window { MercadoPago?: any }
}

async function ensureSdk(): Promise<boolean> {
  if (window.MercadoPago) return true;
  return new Promise<boolean>((resolve) => {
    const existing = document.querySelector('script[src="https://sdk.mercadopago.com/js/v2"]') as HTMLScriptElement | null;
    if (existing) {
      if (window.MercadoPago) return resolve(true);
      existing.addEventListener("load", () => resolve(Boolean(window.MercadoPago)));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const s = document.createElement("script");
    s.src = "https://sdk.mercadopago.com/js/v2";
    s.onload = () => resolve(Boolean(window.MercadoPago));
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

/**
 * Embedded Mercado Pago card form (Card Payment Brick), shown in a modal.
 * The card data is tokenized in the browser and never touches our server.
 * `onPay` receives the Brick's form data and returns the result of charging it.
 */
export default function MpCardForm({ publicKey, amount, payerEmail, onPay, onClose }: {
  publicKey: string;
  amount: number;
  payerEmail?: string;
  onPay: (data: any) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}) {
  const payRef = useRef(onPay);
  payRef.current = onPay;
  const mounted = useRef(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    let controller: any;
    let cancelled = false;
    (async () => {
      const ok = await ensureSdk();
      if (cancelled) return;
      if (!ok || !window.MercadoPago) { setStatus("error"); setMsg("No se pudo cargar el formulario de pago."); return; }
      if (mounted.current) return;
      mounted.current = true;
      try {
        const mp = new window.MercadoPago(publicKey, { locale: "es-MX" });
        const bricks = mp.bricks();
        controller = await bricks.create("cardPayment", "mpCardBrickContainer", {
          initialization: { amount, payer: payerEmail ? { email: payerEmail } : undefined },
          customization: { paymentMethods: { maxInstallments: 1 } },
          callbacks: {
            onReady: () => { if (!cancelled) setStatus("ready"); },
            onError: (e: any) => { setMsg(e?.message || "Revisa los datos de la tarjeta."); },
            onSubmit: async (formData: any) => {
              const cd = formData?.formData ?? formData;
              const res = await payRef.current(cd);
              if (!res.ok) { setMsg(res.error || "El pago fue rechazado. Prueba otra tarjeta."); throw new Error(res.error || "rejected"); }
            },
          },
        });
      } catch {
        setStatus("error"); setMsg("No se pudo iniciar el formulario de pago.");
      }
    })();
    return () => { cancelled = true; try { controller?.unmount?.(); } catch { /* ignore */ } mounted.current = false; };
  }, [publicKey, amount, payerEmail]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div className="w-full max-w-md rounded-t-3xl bg-white p-4 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold">Pagar con tarjeta</h2>
          <button onClick={onClose} className="text-neutral-400">✕</button>
        </div>
        {status === "loading" && <p className="py-6 text-center text-sm text-neutral-400">Cargando formulario seguro…</p>}
        <div id="mpCardBrickContainer" />
        {msg && <p className="mt-2 text-center text-xs text-red-500">{msg}</p>}
        <p className="mt-3 text-center text-[11px] text-neutral-400">Pago seguro procesado por Mercado Pago. Tus datos no se guardan en el restaurante.</p>
      </div>
    </div>
  );
}
