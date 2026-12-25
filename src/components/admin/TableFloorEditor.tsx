"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import type { Table, TableShape } from "@/lib/types";

const COLS = 12;
const ROWS = 10;
const CELL = 64; // px

const SHAPES: { value: TableShape; label: string }[] = [
  { value: "square", label: "⬛ Cuadrado" },
  { value: "circle", label: "⬤ Círculo" },
  { value: "rectangle", label: "▬ Rectángulo" },
];

function TableShape({ shape, label, selected }: { shape: TableShape; label: string; selected: boolean }) {
  const base = `flex items-center justify-center font-bold text-sm select-none transition-all ${selected ? "ring-4 ring-[#E8552A] ring-offset-2" : ""}`;
  if (shape === "circle") return (
    <div className={`${base} rounded-full bg-neutral-700 text-white`} style={{ width: CELL - 8, height: CELL - 8 }}>{label}</div>
  );
  if (shape === "rectangle") return (
    <div className={`${base} rounded-xl bg-neutral-700 text-white`} style={{ width: CELL * 1.8 - 8, height: CELL - 8 }}>{label}</div>
  );
  return (
    <div className={`${base} rounded-xl bg-neutral-700 text-white`} style={{ width: CELL - 8, height: CELL - 8 }}>{label}</div>
  );
}

export default function TableFloorEditor({ slug }: { slug: string }) {
  const [tables, setTables] = useState<Table[]>([]);
  const [rooms, setRooms] = useState<string[]>(["Principal"]);
  const [activeRoom, setActiveRoom] = useState("Principal");
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Panel state
  const [editLabel, setEditLabel] = useState("");
  const [editShape, setEditShape] = useState<TableShape>("square");
  const [editCapacity, setEditCapacity] = useState(4);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [supportWa, setSupportWa] = useState("");
  const [savingPanel, setSavingPanel] = useState(false);

  // New room / new table dialogs
  const [showNewRoom, setShowNewRoom] = useState(false);
  const [newRoomName, setNewRoomName] = useState("");
  const [showNewTable, setShowNewTable] = useState(false);
  const [newTableLabel, setNewTableLabel] = useState("");
  const [newTableShape, setNewTableShape] = useState<TableShape>("square");
  const [newTableCap, setNewTableCap] = useState(4);

  // Drag state
  const dragging = useRef<{ id: string; startX: number; startY: number } | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/tables");
    const data = await res.json();
    const ts: Table[] = data.tables ?? [];
    setTables(ts);
    const roomSet = [...new Set(ts.map((t) => t.room ?? "Principal"))];
    setRooms((prev) => {
      const merged = [...new Set([...prev, ...roomSet])];
      return merged.length ? merged : ["Principal"];
    });
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    fetch("/api/platform").then((r) => r.json()).then((d) => setSupportWa(d.settings?.support_whatsapp ?? "")).catch(() => {});
  }, []);

  // Build QR when selected
  useEffect(() => {
    if (!selected) { setQrUrl(null); return; }
    const t = tables.find((x) => x.id === selected);
    if (!t) return;
    const mesa = t.label.match(/\d+/)?.[0] ?? t.code;
    const url = `${window.location.origin}/r/${slug}?mesa=${encodeURIComponent(mesa)}`;
    QRCode.toDataURL(url, { width: 300, margin: 1 }).then(setQrUrl);
    setEditLabel(t.label);
    setEditShape(t.shape ?? "square");
    setEditCapacity(t.capacity ?? 4);
  }, [selected, tables, slug]);

  const roomTables = tables.filter((t) => (t.room ?? "Principal") === activeRoom);
  const selectedTable = tables.find((t) => t.id === selected) ?? null;

  async function patch(id: string, update: Partial<Table>) {
    setTables((cur) => cur.map((t) => t.id === id ? { ...t, ...update } : t));
    await fetch("/api/admin/tables", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...update }),
    });
  }

  async function savePanel() {
    if (!selected) return;
    setSavingPanel(true);
    await patch(selected, { label: editLabel.trim(), shape: editShape, capacity: editCapacity });
    setSavingPanel(false);
  }

  async function deleteSelected() {
    if (!selected) return;
    if (!confirm(`¿Eliminar ${selectedTable?.label}? El QR de esta mesa dejará de funcionar.`)) return;
    await fetch("/api/admin/tables", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: selected }),
    });
    setTables((cur) => cur.filter((t) => t.id !== selected));
    setSelected(null);
  }

  function downloadQr() {
    if (!qrUrl || !selectedTable) return;
    const a = document.createElement("a");
    a.href = qrUrl;
    a.download = `qr-${selectedTable.label.replace(/\s+/g, "-").toLowerCase()}.png`;
    a.click();
  }

  async function addRoom() {
    const name = newRoomName.trim();
    if (!name) return;
    setRooms((r) => [...new Set([...r, name])]);
    setActiveRoom(name);
    setShowNewRoom(false);
    setNewRoomName("");
  }

  function deleteRoom(room: string) {
    if (tables.some((t) => t.room === room)) {
      alert("Mueve o elimina las mesas de esta sala antes de eliminarla.");
      return;
    }
    setRooms((r) => r.filter((x) => x !== room));
    if (activeRoom === room) setActiveRoom(rooms.find((r) => r !== room) ?? "Principal");
  }

  async function addTable() {
    const label = newTableLabel.trim();
    if (!label) return;
    // Find a free cell
    const occupied = new Set(roomTables.map((t) => `${t.posX},${t.posY}`));
    let px = 0, py = 0;
    outer: for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (!occupied.has(`${x},${y}`)) { px = x; py = y; break outer; }
    }
    const res = await fetch("/api/admin/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label, room: activeRoom, shape: newTableShape, capacity: newTableCap, posX: px, posY: py }),
    });
    const data = await res.json();
    if (data.table) setTables((cur) => [...cur, data.table]);
    setShowNewTable(false);
    setNewTableLabel("");
    setNewTableShape("square");
    setNewTableCap(4);
  }

  // ── Drag and drop on the grid ──────────────────────────────────────────────
  function onDragStart(e: React.DragEvent, id: string) {
    dragging.current = { id, startX: e.clientX, startY: e.clientY };
    e.dataTransfer.effectAllowed = "move";
  }

  function onDropCell(e: React.DragEvent, col: number, row: number) {
    e.preventDefault();
    if (!dragging.current) return;
    const { id } = dragging.current;
    dragging.current = null;
    patch(id, { posX: col, posY: row });
  }

  function onDragOver(e: React.DragEvent) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; }

  return (
    <div className="flex gap-4">
      {/* Left: canvas */}
      <div className="flex-1 overflow-hidden rounded-2xl bg-white shadow-sm">
        {/* Room tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-b px-3 py-2">
          {rooms.map((r) => (
            <div key={r} className="group relative shrink-0">
              <button
                onClick={() => { setActiveRoom(r); setSelected(null); }}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${activeRoom === r ? "bg-[#E8552A] text-white" : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"}`}
              >
                {r}
              </button>
              {rooms.length > 1 && (
                <button
                  onClick={() => deleteRoom(r)}
                  className="absolute -right-1 -top-1 hidden h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[9px] text-white group-hover:flex"
                  title="Eliminar sala"
                >✕</button>
              )}
            </div>
          ))}
          {showNewRoom ? (
            <div className="flex items-center gap-1">
              <input
                autoFocus
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") addRoom(); if (e.key === "Escape") setShowNewRoom(false); }}
                placeholder="Nombre de sala"
                className="rounded-full border border-neutral-300 px-3 py-1 text-xs outline-none focus:border-[#E8552A]"
              />
              <button onClick={addRoom} className="rounded-full bg-emerald-600 px-3 py-1 text-xs text-white">✓</button>
              <button onClick={() => setShowNewRoom(false)} className="rounded-full bg-neutral-200 px-3 py-1 text-xs">✕</button>
            </div>
          ) : (
            <button onClick={() => setShowNewRoom(true)} className="shrink-0 rounded-full border border-dashed border-neutral-300 px-3 py-1 text-xs text-neutral-500 hover:border-[#E8552A] hover:text-[#E8552A]">
              ＋ Nueva sala
            </button>
          )}
        </div>

        {/* Grid canvas */}
        <div className="overflow-auto p-4">
          {loading ? (
            <p className="p-8 text-center text-sm text-neutral-400">Cargando mesas…</p>
          ) : (
            <div
              className="relative bg-neutral-50"
              style={{ width: COLS * CELL, height: ROWS * CELL }}
            >
              {/* Grid lines */}
              {Array.from({ length: ROWS }).map((_, row) =>
                Array.from({ length: COLS }).map((_, col) => (
                  <div
                    key={`${col}-${row}`}
                    onDragOver={onDragOver}
                    onDrop={(e) => onDropCell(e, col, row)}
                    className="absolute border border-neutral-100"
                    style={{ left: col * CELL, top: row * CELL, width: CELL, height: CELL }}
                  />
                ))
              )}

              {/* Tables */}
              {roomTables.map((t) => (
                <div
                  key={t.id}
                  draggable
                  onDragStart={(e) => onDragStart(e, t.id)}
                  onClick={() => setSelected(t.id === selected ? null : t.id)}
                  className="absolute flex cursor-grab items-center justify-center active:cursor-grabbing"
                  style={{ left: t.posX * CELL + 4, top: t.posY * CELL + 4 }}
                  title={`${t.label} · ${t.capacity} personas`}
                >
                  <TableShape shape={t.shape ?? "square"} label={t.label} selected={t.id === selected} />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Add table button */}
        <div className="border-t px-4 py-3">
          {showNewTable ? (
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <label className="mb-0.5 block text-xs text-neutral-500">Nombre</label>
                <input
                  autoFocus
                  value={newTableLabel}
                  onChange={(e) => setNewTableLabel(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") addTable(); }}
                  placeholder="Mesa 10"
                  className="rounded-xl border border-neutral-200 px-3 py-1.5 text-sm outline-none focus:border-[#E8552A]"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-xs text-neutral-500">Forma</label>
                <select value={newTableShape} onChange={(e) => setNewTableShape(e.target.value as TableShape)} className="rounded-xl border border-neutral-200 px-3 py-1.5 text-sm outline-none">
                  {SHAPES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-0.5 block text-xs text-neutral-500">Personas</label>
                <input type="number" min={1} max={30} value={newTableCap} onChange={(e) => setNewTableCap(Number(e.target.value))} onFocus={(e) => { const t = e.target; setTimeout(() => t.select(), 0); }} className="w-20 rounded-xl border border-neutral-200 px-3 py-1.5 text-sm outline-none" />
              </div>
              <button onClick={addTable} className="rounded-xl bg-[#E8552A] px-4 py-1.5 text-sm font-semibold text-white">Agregar</button>
              <button onClick={() => setShowNewTable(false)} className="rounded-xl border border-neutral-200 px-4 py-1.5 text-sm text-neutral-500">Cancelar</button>
            </div>
          ) : (
            <button onClick={() => setShowNewTable(true)} className="rounded-xl border border-dashed border-neutral-300 px-4 py-2 text-sm text-neutral-500 hover:border-[#E8552A] hover:text-[#E8552A]">
              ＋ Agregar mesa a {activeRoom}
            </button>
          )}
        </div>
      </div>

      {/* Right: detail panel */}
      <div className="w-72 shrink-0 rounded-2xl bg-white p-4 shadow-sm">
        {!selected || !selectedTable ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-neutral-400">
            <div className="text-4xl">🪑</div>
            <p className="text-sm">Haz clic en una mesa para ver su detalle</p>
          </div>
        ) : (
          <>
            <h3 className="mb-3 text-base font-bold">{selectedTable.label}</h3>

            {/* QR */}
            <div className="mb-3 flex flex-col items-center rounded-xl bg-neutral-50 p-3">
              {qrUrl ? <img src={qrUrl} alt="QR" className="h-32 w-32" /> : <div className="h-32 w-32 animate-pulse rounded bg-neutral-200" />}
              <button onClick={downloadQr} className="mt-2 text-xs font-semibold text-[#E8552A] hover:underline">⬇ Descargar QR</button>
              <p className="mt-2 text-center text-[11px] text-neutral-400 leading-snug">
                Descarga e imprime este QR en una tarjeta o porta-menú.<br />
                Al escanearlo, el cliente verá el menú y podrá ordenar desde su mesa.
              </p>
              {supportWa && (
                <a
                  href={`https://wa.me/${supportWa}?text=${encodeURIComponent(`Hola, me gustaría solicitar un diseño de tarjeta para mi mesa con el QR de mi menú digital. ¿Pueden ayudarme?`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600 transition"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.136.564 4.133 1.55 5.86L0 24l6.336-1.52A11.942 11.942 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.818a9.818 9.818 0 01-5.004-1.37l-.36-.213-3.76.903.953-3.655-.234-.376A9.818 9.818 0 1112 21.818z"/></svg>
                  Solicitar diseño de tarjeta
                </a>
              )}
            </div>

            {/* Edit fields */}
            <div className="space-y-3">
              <div>
                <label className="mb-0.5 block text-xs font-semibold text-neutral-500">Nombre</label>
                <input value={editLabel} onChange={(e) => setEditLabel(e.target.value)} className="w-full rounded-xl border border-neutral-200 px-3 py-1.5 text-sm outline-none focus:border-[#E8552A]" />
              </div>
              <div>
                <label className="mb-0.5 block text-xs font-semibold text-neutral-500">Forma</label>
                <select value={editShape} onChange={(e) => setEditShape(e.target.value as TableShape)} className="w-full rounded-xl border border-neutral-200 px-3 py-1.5 text-sm outline-none">
                  {SHAPES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-0.5 block text-xs font-semibold text-neutral-500">Capacidad (personas)</label>
                <input type="number" min={1} max={30} value={editCapacity} onChange={(e) => setEditCapacity(Number(e.target.value))} onFocus={(e) => { const t = e.target; setTimeout(() => t.select(), 0); }} className="w-full rounded-xl border border-neutral-200 px-3 py-1.5 text-sm outline-none" />
              </div>
              <div>
                <label className="mb-0.5 block text-xs font-semibold text-neutral-500">Sala</label>
                <select value={selectedTable.room ?? "Principal"} onChange={(e) => patch(selected, { room: e.target.value })} className="w-full rounded-xl border border-neutral-200 px-3 py-1.5 text-sm outline-none">
                  {rooms.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              <button onClick={savePanel} disabled={savingPanel} className="w-full rounded-xl bg-[#E8552A] py-2 text-sm font-semibold text-white disabled:opacity-50">
                {savingPanel ? "Guardando…" : "✓ Guardar cambios"}
              </button>
              <button onClick={deleteSelected} className="w-full rounded-xl border border-red-200 py-2 text-sm font-semibold text-red-600 hover:bg-red-50">
                🗑 Eliminar mesa
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
