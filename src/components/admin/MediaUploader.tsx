"use client";

import { useRef, useState } from "react";

export default function MediaUploader({
  label, accept, currentUrl, onUploaded, kind = "image",
}: {
  label: string;
  accept: string;
  currentUrl?: string;
  onUploaded: (url: string) => void;
  kind?: "image" | "video";
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setErr("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (data.url) onUploaded(data.url);
      else setErr(data.detail || "No se pudo subir");
    } catch {
      setErr("Error de red");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div>
      <p className="text-xs text-neutral-500">{label}</p>
      <div className="mt-1 flex items-center gap-3">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-neutral-100">
          {currentUrl ? (
            kind === "video" ? (
              <video src={currentUrl} className="h-full w-full object-cover" muted />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={currentUrl} alt="" className="h-full w-full object-cover" />
            )
          ) : (
            <div className="grid h-full w-full place-items-center text-xl">{kind === "video" ? "🎞️" : "🖼️"}</div>
          )}
        </div>
        <div className="flex-1">
          <input ref={inputRef} type="file" accept={accept} onChange={onPick} className="hidden" />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium disabled:opacity-50"
          >
            {busy ? "Subiendo…" : currentUrl ? "Cambiar archivo" : "Subir archivo"}
          </button>
          {currentUrl && (
            <button type="button" onClick={() => onUploaded("")} className="ml-2 text-xs text-neutral-400 hover:text-red-500">
              Quitar
            </button>
          )}
          {err && <p className="mt-1 text-[11px] text-red-500">{err}</p>}
        </div>
      </div>
    </div>
  );
}
