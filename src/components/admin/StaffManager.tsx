"use client";

import { useState } from "react";
import type { StaffUser } from "@/lib/types";
import { SECTIONS, PRESETS, type SectionKey } from "@/lib/permissions";

export default function StaffManager({ initialStaff, loginUrl }: { initialStaff: StaffUser[]; loginUrl: string }) {
  const [staff, setStaff] = useState<StaffUser[]>(initialStaff);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [perms, setPerms] = useState<SectionKey[]>(PRESETS[1].sections); // default: Mesero
  const [preset, setPreset] = useState<string>("mesero");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function applyPreset(key: string) {
    setPreset(key);
    const p = PRESETS.find((x) => x.key === key);
    if (p && key !== "custom") setPerms(p.sections);
    setError(null);
  }

  function toggle(section: SectionKey) {
    setPerms((cur) => (cur.includes(section) ? cur.filter((s) => s !== section) : [...cur, section]));
    setPreset("custom");
    setError(null);
  }

  async function add() {
    if (!form.name.trim() || !form.email.trim() || !form.password.trim() || saving) return;
    if (perms.length === 0) { setError("Marca al menos un acceso."); return; }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/staff", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, permissions: perms }),
      });
      const data = await res.json();
      if (!res.ok || !data.staff) {
        setError(data.error === "email_taken" ? "Ese email ya está registrado." : "No se pudo agregar. Revisa los datos.");
        return;
      }
      setStaff((cur) => [...cur, data.staff]);
      setForm({ name: "", email: "", password: "" });
      applyPreset("mesero");
    } finally {
      setSaving(false);
    }
  }

  async function remove(s: StaffUser) {
    if (!confirm(`¿Quitar a ${s.name}? Ya no podrá iniciar sesión.`)) return;
    setStaff((cur) => cur.filter((x) => x.id !== s.id));
    await fetch("/api/admin/staff", {
      method: "DELETE", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: s.id }),
    });
  }

  function onSaved(id: string, permissions: string[], role: StaffUser["role"]) {
    setStaff((cur) => cur.map((x) => (x.id === id ? { ...x, permissions, role } : x)));
  }

  const set = (patch: Partial<typeof form>) => { setForm((f) => ({ ...f, ...patch })); setError(null); };

  return (
    <div className="space-y-4">
      {/* Add form */}
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-sm font-bold text-neutral-700">Agregar personal</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Nombre" value={form.name} onChange={(v) => set({ name: v })} placeholder="Ej. María López" />
          <Field label="Email (para iniciar sesión)" value={form.email} onChange={(v) => set({ email: v })} placeholder="maria@correo.com" type="email" />
          <Field label="Contraseña" value={form.password} onChange={(v) => set({ password: v })} placeholder="Mínimo 4 caracteres" />
        </div>

        {/* Preset */}
        <label className="mt-4 block text-xs font-semibold text-neutral-500">
          Plantilla de acceso
          <select value={preset} onChange={(e) => applyPreset(e.target.value)}
            className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm text-neutral-900 sm:w-72">
            {PRESETS.map((p) => (
              <option key={p.key} value={p.key}>{p.label} — {p.hint}</option>
            ))}
          </select>
        </label>

        {/* Section checkboxes */}
        <p className="mt-4 mb-2 text-xs font-semibold text-neutral-500">¿A qué secciones puede entrar?</p>
        <PermGrid value={perms} onToggle={toggle} />

        {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
        <button onClick={add} disabled={saving}
          className="mt-4 rounded-xl bg-[#E8552A] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
          {saving ? "Agregando…" : "+ Agregar"}
        </button>
      </div>

      {/* List */}
      <div className="space-y-2">
        {staff.length === 0 && <p className="rounded-2xl bg-white p-5 text-sm text-neutral-400 shadow-sm">Aún no has agregado personal.</p>}
        {staff.map((s) => (
          <StaffRow key={s.id} s={s} onRemove={() => remove(s)} onSaved={onSaved} />
        ))}
      </div>

      <div className="rounded-xl bg-blue-50 p-3 text-xs text-blue-700">
        👥 El personal inicia sesión en <span className="font-semibold">{loginUrl}</span> con su email y contraseña.
        Cada quien solo ve y entra a las secciones que le marcaste; si teclea la URL de otra, el sistema lo regresa.
      </div>
    </div>
  );
}

function StaffRow({ s, onRemove, onSaved }: {
  s: StaffUser; onRemove: () => void; onSaved: (id: string, p: string[], r: StaffUser["role"]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [perms, setPerms] = useState<SectionKey[]>(s.permissions as SectionKey[]);
  const [saving, setSaving] = useState(false);
  const isAdmin = s.role === "RESTAURANT_ADMIN";
  const count = isAdmin ? SECTIONS.length : s.permissions.length;

  function toggle(section: SectionKey) {
    setPerms((cur) => (cur.includes(section) ? cur.filter((x) => x !== section) : [...cur, section]));
  }

  async function save() {
    if (perms.length === 0 || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/staff", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: s.id, permissions: perms }),
      });
      const data = await res.json();
      if (res.ok) { onSaved(s.id, data.permissions, data.role); setOpen(false); }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-2xl bg-white shadow-sm">
      <div className="flex items-center justify-between gap-2 p-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{s.name}</p>
          <p className="truncate text-xs text-neutral-400">{s.email}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${isAdmin ? "bg-[#E8552A]/10 text-[#E8552A]" : "bg-neutral-100 text-neutral-600"}`}>
            {isAdmin ? "Acceso total" : `${count} ${count === 1 ? "acceso" : "accesos"}`}
          </span>
          <button onClick={() => { setPerms(s.permissions as SectionKey[]); setOpen((o) => !o); }}
            className="rounded-lg px-2 py-1 text-xs text-neutral-500 hover:bg-neutral-100" title="Editar accesos">
            {open ? "Cerrar" : "Editar accesos"}
          </button>
          <button onClick={onRemove} className="text-neutral-300 hover:text-red-500" title="Quitar">🗑</button>
        </div>
      </div>
      {open && (
        <div className="border-t px-4 py-4">
          <PermGrid value={perms} onToggle={toggle} />
          <button onClick={save} disabled={saving || perms.length === 0}
            className="mt-3 rounded-xl bg-[#E8552A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {saving ? "Guardando…" : "Guardar accesos"}
          </button>
        </div>
      )}
    </div>
  );
}

function PermGrid({ value, onToggle }: { value: SectionKey[]; onToggle: (s: SectionKey) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {SECTIONS.map((sec) => {
        const on = value.includes(sec.key);
        return (
          <button key={sec.key} type="button" onClick={() => onToggle(sec.key)}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm ${
              on ? "border-[#E8552A] bg-[#E8552A]/5 text-neutral-900" : "border-neutral-200 text-neutral-500"
            }`}>
            <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] ${
              on ? "border-[#E8552A] bg-[#E8552A] text-white" : "border-neutral-300 text-transparent"
            }`}>✓</span>
            <span>{sec.icon} {sec.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function Field({ label, value, onChange, placeholder, type = "text" }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string;
}) {
  return (
    <label className="block text-xs text-neutral-500">
      {label}
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm text-neutral-900" />
    </label>
  );
}
