"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";

export default function CompartirView({ name, slug, menuUrl }: { name: string; slug: string; menuUrl: string }) {
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    QRCode.toDataURL(menuUrl, { width: 320, margin: 2, color: { dark: "#1a1a1a", light: "#ffffff" } })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [menuUrl]);

  function copy() {
    navigator.clipboard.writeText(menuUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  }

  function downloadQr() {
    if (!qrDataUrl) return;
    const a = document.createElement("a");
    a.href = qrDataUrl;
    a.download = `menu-qr-${slug}.png`;
    a.click();
  }

  const whatsappText = encodeURIComponent(`¡Hola! Visita nuestro menú digital aquí 👉 ${menuUrl}`);
  const whatsappShare = `https://wa.me/?text=${whatsappText}`;

  return (
    <div className="max-w-lg space-y-6">
      <div>
        <h1 className="text-2xl font-black text-neutral-800">Compartir menú</h1>
        <p className="mt-1 text-sm text-neutral-500">Tu menú digital ya está en línea. Comparte el enlace o descarga el QR.</p>
      </div>

      {/* Enlace */}
      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-3">
        <p className="font-semibold text-neutral-700">🔗 Tu enlace</p>
        <div className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2">
          <span className="flex-1 truncate text-sm text-neutral-600">{menuUrl}</span>
          <button
            onClick={copy}
            className="shrink-0 rounded-lg bg-[#E8552A] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#d04a22]"
          >
            {copied ? "✓ Copiado" : "Copiar"}
          </button>
        </div>
        <div className="flex gap-2 flex-wrap">
          <a
            href={menuUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 rounded-xl border border-neutral-200 px-4 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-50 transition"
          >
            👁️ Ver mi menú
          </a>
          <a
            href={whatsappShare}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 transition"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.136.564 4.133 1.55 5.86L0 24l6.336-1.52A11.942 11.942 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.818a9.818 9.818 0 01-5.004-1.37l-.36-.213-3.76.903.953-3.655-.234-.376A9.818 9.818 0 1112 21.818z"/></svg>
            Compartir por WhatsApp
          </a>
        </div>
      </div>

      {/* QR */}
      <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
        <p className="font-semibold text-neutral-700">🔳 Código QR de tu menú</p>
        <p className="text-xs text-neutral-500">Comparte este QR para que tus clientes hagan pedidos para <strong>llevar</strong>, <strong>recoger</strong> o hagan <strong>reservaciones</strong> desde su celular. Para pedidos desde mesa dentro del local, usa los QR de la sección <strong>QR mesas</strong>.</p>
        {qrDataUrl ? (
          <div className="flex flex-col items-center gap-4">
            <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrDataUrl} alt="QR del menú" width={200} height={200} className="rounded-lg" />
              <p className="mt-2 text-center text-xs text-neutral-400">{name}</p>
            </div>
            <button
              onClick={downloadQr}
              className="flex items-center gap-2 rounded-xl bg-neutral-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-neutral-700 transition"
            >
              ⬇️ Descargar QR
            </button>
          </div>
        ) : (
          <div className="flex h-48 items-center justify-center text-neutral-400 text-sm">Generando QR…</div>
        )}
      </div>

      {/* Tips */}
      <div className="rounded-2xl border border-orange-100 bg-orange-50 p-4 space-y-1">
        <p className="text-sm font-semibold text-orange-700">💡 Tips para compartir</p>
        <ul className="text-xs text-orange-600 space-y-1 list-disc list-inside">
          <li>Compártelo para que hagan pedidos para llevar o recoger sin llamar.</li>
          <li>Colócalo en tu mostrador para que los clientes hagan reservaciones.</li>
          <li>Súbelo a tus redes sociales para recibir pedidos en línea.</li>
          <li>Mándalo por WhatsApp a tus clientes frecuentes.</li>
          <li>Para pedidos desde mesa en el local, usa <strong>QR mesas</strong>.</li>
        </ul>
      </div>
    </div>
  );
}
