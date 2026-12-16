"use client";

import { useEffect, useState } from "react";
import type { Table, TableShape } from "@/lib/types";

const CELL = 52;

interface SessionRow {
  id: string;
  label: string;
  mesa: string;
  partySize: number;
  status: string;
  arrivalTime?: string | null;
  people: number;
  hasItems: boolean;
}

interface Props {
  rows: SessionRow[];
  selected: string | null;
  onSelect: (sessionId: string) => void;
  onSeat: (sessionId: string) => void;
  onFree: (sessionId: string) => void;
  loadingList: boolean;
}

function TableShape({ shape, label, color, selected, total }: {
  shape: TableShape; label: string; color: string; selected: boolean; total?: string;
}) {
  const ring = selected ? "ring-4 ring-white ring-offset-1" : "";
  const base = `flex flex-col items-center justify-center font-bold text-xs select-none ${ring}`;
  const inner = (w: number, h: number, extra = "") => (
    <div className={`${base} ${color} ${extra} text-white`} style={{ width: w, height: h }}>
      <span className="leading-tight">{label}</span>
      {total && <span className="mt-0.5 text-[10px] font-normal opacity-90">{total}</span>}
    </div>
  );
  if (shape === "circle") return inner(CELL - 10, CELL - 10, "rounded-full");
  if (shape === "rectangle") return inner(Math.round(CELL * 1.75) - 8, CELL - 10, "rounded-xl");
  return inner(CELL - 10, CELL - 10, "rounded-xl");
}

export default function FloorMap({ rows, selected, onSelect, onSeat, onFree, loadingList }: Props) {
  const [tables, setTables] = useState<Table[]>([]);
  const [rooms, setRooms] = useState<string[]>(["Principal"]);
  const [activeRoom, setActiveRoom] = useState("Principal");
  const [loadingTables, setLoadingTables] = useState(true);

  useEffect(() => {
    fetch("/api/admin/tables").then((r) => r.json()).then((data) => {
      const ts: Table[] = data.tables ?? [];
      setTables(ts);
      const roomSet = [...new Set(ts.map((t) => t.room ?? "Principal"))];
      setRooms(roomSet.length ? roomSet : ["Principal"]);
      setLoadingTables(false);
    });
  }, []);

  // Map session by label to find occupation
  const sessionByLabel = new Map<string, SessionRow>();
  for (const r of rows) sessionByLabel.set(r.label, r);

  const roomTables = tables.filter((t) => (t.room ?? "Principal") === activeRoom);

  // Canvas size adapts to the bounding box of actual tables (min 2×2)
  const maxCol = roomTables.length ? Math.max(...roomTables.map((t) => t.posX ?? 0)) : 1;
  const maxRow = roomTables.length ? Math.max(...roomTables.map((t) => t.posY ?? 0)) : 1;
  const canvasCols = Math.max(maxCol + 2, 2);
  const canvasRows = Math.max(maxRow + 2, 2);

  function tableColor(t: Table, session: SessionRow | undefined): string {
    if (!session) return "bg-emerald-500 hover:bg-emerald-600"; // available
    if (session.status === "reserved") return "bg-amber-400 hover:bg-amber-500";
    return "bg-red-500 hover:bg-red-600"; // occupied
  }

  if (loadingTables) return (
    <div className="flex h-40 items-center justify-center text-sm text-neutral-400">Cargando plano…</div>
  );

  return (
    <div className="flex flex-col rounded-2xl bg-white shadow-sm overflow-hidden">
      {/* Legend + refresh */}
      <div className="flex items-center gap-4 border-b px-4 py-2 text-xs text-neutral-500">
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded bg-emerald-500"></span>Disponible</span>
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded bg-red-500"></span>Ocupada</span>
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded bg-amber-400"></span>Reservada</span>
        {loadingList && <span className="ml-auto animate-pulse">actualizando…</span>}
      </div>

      {/* Room tabs */}
      {rooms.length > 1 && (
        <div className="flex gap-1 overflow-x-auto border-b px-3 py-2">
          {rooms.map((r) => {
            const roomCount = tables
              .filter((t) => (t.room ?? "Principal") === r)
              .filter((t) => sessionByLabel.has(t.label))
              .length;
            return (
              <button
                key={r}
                onClick={() => setActiveRoom(r)}
                className={`relative shrink-0 rounded-full px-4 py-1 text-xs font-semibold transition-colors ${activeRoom === r ? "bg-[#E8552A] text-white" : "bg-neutral-100 text-neutral-500 hover:bg-neutral-200"}`}
              >
                {r}
                {roomCount > 0 && (
                  <span className={`absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold ${activeRoom === r ? "bg-white text-[#E8552A]" : "bg-[#E8552A] text-white"}`}>
                    {roomCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Canvas */}
      <div className="overflow-auto p-3">
        <div className="relative bg-neutral-50 rounded-xl" style={{ width: canvasCols * CELL, height: canvasRows * CELL }}>
          {/* Grid cells */}
          {Array.from({ length: canvasRows }).map((_, row) =>
            Array.from({ length: canvasCols }).map((_, col) => (
              <div
                key={`${col}-${row}`}
                className="absolute border border-neutral-100"
                style={{ left: col * CELL, top: row * CELL, width: CELL, height: CELL }}
              />
            ))
          )}

          {/* Table shapes */}
          {roomTables.map((t) => {
            const session = sessionByLabel.get(t.label);
            const color = tableColor(t, session);
            const isSelected = session ? session.id === selected : false;
            const isRect = (t.shape ?? "square") === "rectangle";

            return (
              <div
                key={t.id}
                className="absolute flex cursor-pointer items-center justify-center"
                style={{ left: t.posX * CELL + 5, top: t.posY * CELL + 5 }}
                onClick={() => {
                  if (!session) return;
                  if (session.status === "reserved") return;
                  onSelect(session.id);
                }}
                title={session ? `${t.label} · ${session.people} pers.` : `${t.label} · libre`}
              >
                <TableShape
                  shape={t.shape ?? "square"}
                  label={t.label}
                  color={color}
                  selected={isSelected}
                />
                {/* Reserved action */}
                {session?.status === "reserved" && (
                  <div className="absolute -bottom-5 left-0 right-0 flex justify-center gap-0.5">
                    <button
                      onClick={(e) => { e.stopPropagation(); onSeat(session.id); }}
                      className="rounded bg-emerald-600 px-1 py-0.5 text-[9px] text-white shadow"
                      title="Sentar"
                    >Sentar</button>
                    <button
                      onClick={(e) => { e.stopPropagation(); onFree(session.id); }}
                      className="rounded bg-red-500 px-1 py-0.5 text-[9px] text-white shadow"
                      title="Liberar"
                    >Liberar</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {roomTables.length === 0 && (
          <p className="p-6 text-sm text-neutral-400 text-center">Esta sala no tiene mesas configuradas aun.</p>
        )}
      </div>
    </div>
  );
}
