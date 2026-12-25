"use client";

import { useState, useMemo, useEffect } from "react";
import type { Restaurant, Subscription, PlanId, SubscriptionStatus, PlanDef, RestaurantFeature } from "@/lib/types";
import { PLAN_LIST, PLANS } from "@/lib/plans";
import { formatMoney } from "@/lib/currency";

// ─── Types ───────────────────────────────────────────────────────────────────
export interface RestaurantRow {
  restaurant: Restaurant;
  sub: Subscription & { startDate?: string };
  ownerName?: string;
  ownerEmail?: string;
  productCount: number;
  orderCount: number;
  createdAt?: string;
}

interface Props {
  rows: RestaurantRow[];
  mrr: number;
  arr: number;
  initialPlans?: Record<PlanId, PlanDef>;
}

// ─── Status helpers ───────────────────────────────────────────────────────────
function subStatusLabel(sub: Subscription & { startDate?: string }, restaurant: Restaurant) {
  if (!restaurant.active) return { label: "Suspendida", color: "bg-red-100 text-red-700" };
  const now = new Date();
  const next = sub.nextBilling ? new Date(sub.nextBilling) : null;
  const trialEnd = sub.trialEnd ? new Date(sub.trialEnd) : null;

  if (sub.status === "canceled") return { label: "Cancelada", color: "bg-neutral-100 text-neutral-500" };
  if (trialEnd && now < trialEnd) {
    const days = Math.ceil((trialEnd.getTime() - now.getTime()) / 86400000);
    return { label: `Prueba (${days}d)`, color: "bg-blue-100 text-blue-700" };
  }
  if (next) {
    const days = Math.ceil((next.getTime() - now.getTime()) / 86400000);
    if (days < 0 && days >= -5) return { label: `Tolerancia (${-days}d)`, color: "bg-orange-100 text-orange-700" };
    if (days < -5) return { label: "Vencida", color: "bg-red-100 text-red-700" };
    if (days <= 3) return { label: `Vence en ${days}d`, color: "bg-amber-100 text-amber-700" };
  }
  return { label: "Activa", color: "bg-emerald-100 text-emerald-700" };
}

function daysToExpiry(sub: Subscription) {
  const next = sub.nextBilling ? new Date(sub.nextBilling) : null;
  if (!next) return null;
  return Math.ceil((next.getTime() - Date.now()) / 86400000);
}

// ─── Mini bar chart ───────────────────────────────────────────────────────────
function BarChart({ data, format = "number" }: { data: { label: string; value: number; color?: string }[]; format?: "number" | "currency" }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="flex items-end gap-2 h-28">
      {data.map((d) => (
        <div key={d.label} className="flex flex-col items-center flex-1 gap-1">
          <span className="text-[10px] text-neutral-500 font-semibold">
            {format === "currency" ? `$${(d.value / 1000).toFixed(1)}k` : d.value}
          </span>
          <div className="w-full rounded-t-lg" style={{ height: `${Math.max((d.value / max) * 96, 4)}px`, backgroundColor: d.color ?? "#E8552A", opacity: 0.85 }} />
          <span className="text-[10px] text-neutral-400 text-center leading-tight">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

function PieSlice({ pct, color }: { pct: number; color: string }) {
  const r = 40, cx = 50, cy = 50;
  const angle = (pct / 100) * 360;
  const rad = (angle * Math.PI) / 180;
  const x = cx + r * Math.sin(rad);
  const y = cy - r * Math.cos(rad);
  const large = angle > 180 ? 1 : 0;
  if (pct >= 100) return <circle cx={cx} cy={cy} r={r} fill={color} />;
  if (pct <= 0) return null;
  return <path d={`M${cx},${cy} L${cx},${cy - r} A${r},${r} 0 ${large},1 ${x},${y} Z`} fill={color} />;
}

// ─── Tabs ─────────────────────────────────────────────────────────────────────
const TABS = ["Dashboard", "Restaurantes", "Suscripciones", "Leads", "Planes", "Ajustes"] as const;
type Tab = typeof TABS[number];

// ─── Main component ───────────────────────────────────────────────────────────
export default function SuperAdminClient({ rows, mrr, arr, initialPlans }: Props) {
  const [tab, setTab] = useState<Tab>("Dashboard");
  const [search, setSearch] = useState("");
  const [filterPlan, setFilterPlan] = useState<PlanId | "all">("all");
  // ── Leads ─────────────────────────────────────────────────────────────────
  const [leads, setLeads] = useState<{ id: string; name: string; whatsapp: string; restaurant_name: string; city: string; created_at: string }[]>([]);

  useEffect(() => {
    if (tab === "Leads") {
      fetch("/api/leads").then((r) => r.json()).then((d) => setLeads(d.leads ?? [])).catch(() => {});
    }
  }, [tab]);

  // ── Ajustes de plataforma ──────────────────────────────────────────────────
  const [settingsWa, setSettingsWa] = useState("");
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);

  useEffect(() => {
    if (tab === "Ajustes") {
      fetch("/api/super-admin/settings").then((r) => r.json()).then((d) => {
        setSettingsWa(d.settings?.support_whatsapp ?? "");
      }).catch(() => {});
    }
  }, [tab]);
  const [filterStatus, setFilterStatus] = useState<"all" | "active" | "expiring" | "expired" | "suspended">("all");
  const [loading, setLoading] = useState<string | null>(null);
  const [localRows, setLocalRows] = useState(rows);

  // ── New restaurant modal state ────────────────────────────────────────────
  const [showNewModal, setShowNewModal] = useState(false);
  const [newForm, setNewForm] = useState({ name: "", slug: "", plan: "pro" as PlanId, ownerName: "", ownerEmail: "", ownerPassword: "" });
  const [newSaving, setNewSaving] = useState(false);
  const [newError, setNewError] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null); // restaurantId

  async function createRestaurant() {
    setNewSaving(true); setNewError("");
    const res = await fetch("/api/super-admin/restaurants", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newForm),
    });
    const json = await res.json() as { ok?: boolean; error?: string; restaurantId?: string };
    if (!res.ok || !json.ok) { setNewError(json.error ?? "Error desconocido"); setNewSaving(false); return; }
    setShowNewModal(false);
    setNewForm({ name: "", slug: "", plan: "pro", ownerName: "", ownerEmail: "", ownerPassword: "" });
    setNewSaving(false);
    // Reload page to show new restaurant
    window.location.reload();
  }

  async function deleteRestaurant(id: string) {
    setDeleteConfirm(null);
    setLoading(id + "-delete");
    const res = await fetch("/api/super-admin/restaurants", {
      method: "DELETE", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      setLocalRows((prev) => prev.filter((r) => r.restaurant.id !== id));
    } else {
      const j = await res.json() as { error?: string };
      alert(`Error al eliminar: ${j.error}`);
    }
    setLoading(null);
  }

  // ── Plans editor state ────────────────────────────────────────────────────
  const [editingPlan, setEditingPlan] = useState<PlanId | null>(null);
  const [planDraft, setPlanDraft] = useState<Record<PlanId, PlanDef>>(initialPlans ?? { ...PLANS });
  const [planSaving, setPlanSaving] = useState(false);
  const [planSaved, setPlanSaved] = useState(false);

  function startEdit(id: PlanId) {
    setEditingPlan(id);
    setPlanSaved(false);
  }
  function cancelEdit() { setEditingPlan(null); }
  function patchDraft(id: PlanId, field: keyof PlanDef, raw: string) {
    setPlanDraft((prev) => {
      const plan = { ...prev[id] };
      if (field === "priceMonthly" || field === "priceAnnual" || field === "languages") {
        (plan as Record<string, unknown>)[field] = Number(raw) || 0;
      } else if (field === "maxProducts") {
        (plan as Record<string, unknown>)[field] = raw === "" || raw === "0" ? null : Number(raw);
      } else if (field === "video" || field === "customDomain" || field === "currencyConverter") {
        (plan as Record<string, unknown>)[field] = raw === "true";
      } else {
        (plan as Record<string, unknown>)[field] = raw;
      }
      return { ...prev, [id]: plan };
    });
  }
  async function savePlan(id: PlanId) {
    setPlanSaving(true);
    const res = await fetch("/api/super-admin/plans", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [id]: planDraft[id] }),
    });
    setPlanSaving(false);
    if (!res.ok) {
      const j = await res.json() as { error?: string };
      alert(`Error al guardar plan: ${j.error ?? res.status}`);
      return;
    }
    setPlanSaved(true);
    setEditingPlan(null);
  }

  // ── Stats ─────────────────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const total = localRows.length;
    const active = localRows.filter((r) => r.restaurant.active).length;
    const suspended = localRows.filter((r) => !r.restaurant.active).length;
    const monthly = localRows.filter((r) => r.sub.period === "monthly" && r.restaurant.active).length;
    const annual = localRows.filter((r) => r.sub.period === "annual" && r.restaurant.active).length;
    const expiring = localRows.filter((r) => { const d = daysToExpiry(r.sub); return d !== null && d >= 0 && d <= 3; }).length;
    const expired = localRows.filter((r) => { const d = daysToExpiry(r.sub); return d !== null && d < 0; }).length;
    const trialing = localRows.filter((r) => r.sub.status === "trialing").length;
    return { total, active, suspended, monthly, annual, expiring, expired, trialing };
  }, [localRows]);

  const planDist = useMemo(() => PLAN_LIST.map((p) => ({
    label: p.name,
    value: localRows.filter((r) => r.sub.plan === p.id).length,
    color: p.id === "pro" ? "#E8552A" : "#10b981",
  })), [localRows]);

  // MRR broken down by plan (real data from subscriptions)
  const mrrByPlan = useMemo(() => PLAN_LIST.map((p) => {
    const planMrr = localRows.reduce((acc, row) => {
      if (!row.restaurant.active || row.sub.status === "trialing") return acc;
      if (row.sub.plan !== p.id) return acc;
      const planDef = planDraft[p.id];
      return acc + (row.sub.period === "annual" ? planDef.priceAnnual / 12 : planDef.priceMonthly);
    }, 0);
    return { label: p.name, value: Math.round(planMrr), color: p.id === "pro" ? "#E8552A" : "#10b981" };
  }), [localRows, planDraft]);

  // Cumulative restaurant growth grouped by creation month
  const growthData = useMemo(() => {
    const byMonth = new Map<string, number>();
    for (const row of localRows) {
      if (row.createdAt) {
        const month = row.createdAt.slice(0, 7);
        byMonth.set(month, (byMonth.get(month) ?? 0) + 1);
      }
    }
    if (byMonth.size === 0) return [];
    const months = [...byMonth.keys()].sort();
    let cumulative = 0;
    return months.map((m) => {
      cumulative += byMonth.get(m)!;
      const [yr, mo] = m.split("-");
      const label = new Date(Number(yr), Number(mo) - 1).toLocaleDateString("es-MX", { month: "short", year: "2-digit" });
      return { label, value: cumulative, color: "#E8552A" };
    });
  }, [localRows]);

  // ── Filtered restaurants ──────────────────────────────────────────────────
  const filtered = useMemo(() => localRows.filter((row) => {
    const q = search.toLowerCase();
    if (q && !row.restaurant.name.toLowerCase().includes(q) && !row.ownerEmail?.toLowerCase().includes(q)) return false;
    if (filterPlan !== "all" && row.sub.plan !== filterPlan) return false;
    if (filterStatus !== "all") {
      const d = daysToExpiry(row.sub);
      if (filterStatus === "active" && (!row.restaurant.active || (d !== null && d < 0))) return false;
      if (filterStatus === "expiring" && !(d !== null && d >= 0 && d <= 3)) return false;
      if (filterStatus === "expired" && !(d !== null && d < 0)) return false;
      if (filterStatus === "suspended" && row.restaurant.active) return false;
    }
    return true;
  }), [localRows, search, filterPlan, filterStatus]);

  // ── Actions ───────────────────────────────────────────────────────────────
  async function toggleSuspend(row: RestaurantRow) {
    const id = row.restaurant.id;
    setLoading(id);
    const active = !row.restaurant.active;
    await fetch("/api/super-admin/restaurants", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, active }) });
    setLocalRows((prev) => prev.map((r) => r.restaurant.id === id ? { ...r, restaurant: { ...r.restaurant, active } } : r));
    setLoading(null);
  }

  async function changePlan(row: RestaurantRow, plan: PlanId) {
    const restaurantId = row.restaurant.id;
    setLoading(restaurantId + "-plan");
    await fetch("/api/super-admin/subscriptions", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ restaurantId, plan }) });
    setLocalRows((prev) => prev.map((r) => r.restaurant.id === restaurantId ? { ...r, sub: { ...r.sub, plan } } : r));
    setLoading(null);
  }

  function phoneDigits(phone: string): string {
    let digits = phone.replace(/\D/g, "");
    if (digits.length === 10) digits = "52" + digits;
    return digits;
  }

  function waLink(row: RestaurantRow): string | null {
    const phone = row.restaurant.phone;
    if (!phone) return null;
    const digits = phoneDigits(phone);
    const days = daysToExpiry(row.sub);
    const expiryDate = row.sub.nextBilling
      ? new Date(row.sub.nextBilling).toLocaleDateString("es-MX")
      : "próximamente";
    const name = row.ownerName ?? "Propietario";
    const rest = row.restaurant.name;
    const appUrl = "https://menudigital-teal-psi.vercel.app/admin";
    let msg: string;
    if (days !== null && days <= 0) {
      msg = `⚠️ Hola ${name}, tu suscripción de *${rest}* ya venció. Tienes 5 días de tolerancia para renovar antes de que tu cuenta sea suspendida.\n\nRenueva en: ${appUrl}\n\n— Equipo Salur`;
    } else if (days === 1) {
      msg = `⚠️ Hola ${name}, tu suscripción de *${rest}* vence *mañana* (${expiryDate}).\n\nRenueva en: ${appUrl}\n\n— Equipo Salur`;
    } else {
      msg = `🔔 Hola ${name}, tu suscripción de *${rest}* vence en *${days} días* (${expiryDate}).\n\nPara mantener tu menú activo, renueva tu plan:\n${appUrl}\n\n— Equipo Salur`;
    }
    return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
  }

  function waPaymentReminder(row: RestaurantRow): string | null {
    const phone = row.restaurant.phone;
    if (!phone) return null;
    const digits = phoneDigits(phone);
    const name = row.ownerName ?? "Propietario";
    const rest = row.restaurant.name;
    const nextBilling = row.sub.nextBilling
      ? new Date(row.sub.nextBilling).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" })
      : null;
    const period = row.sub.period === "annual" ? "anual ($2,500)" : "mensual ($350)";
    const msg = nextBilling
      ? `💳 Hola ${name}, te recordamos que el próximo pago de tu Menú Digital *${rest}* (plan ${period}) está programado para el *${nextBilling}*.\n\nSi tienes alguna duda o quieres cambiar tu método de pago, estamos para ayudarte.\n\n— Equipo Salur`
      : `💳 Hola ${name}, te recordamos que tu suscripción de Menú Digital *${rest}* (plan ${period}) está próxima a renovarse.\n\nCualquier duda, aquí estamos.\n\n— Equipo Salur`;
    return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
  }

  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [dateInput, setDateInput] = useState("");
  const [editingNotes, setEditingNotes] = useState<string | null>(null);
  const [notesInput, setNotesInput] = useState("");

  function openDateEditor(row: RestaurantRow) {
    const current = row.sub.nextBilling ?? row.sub.trialEnd ?? new Date().toISOString().slice(0, 10);
    setDateInput(current.slice(0, 10));
    setEditingDate(row.restaurant.id);
  }

  async function saveDateSub(restaurantId: string) {
    if (!dateInput) return;
    setLoading(restaurantId + "-date");
    const res = await fetch("/api/super-admin/subscriptions", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restaurantId, nextBilling: dateInput, status: "active" }),
    });
    setLoading(null);
    if (!res.ok) { alert("Error al guardar fecha"); return; }
    setLocalRows((prev) => prev.map((r) => r.restaurant.id === restaurantId
      ? { ...r, sub: { ...r.sub, nextBilling: dateInput, status: "active" as SubscriptionStatus } } : r));
    setEditingDate(null);
  }

  const FEATURE_LABELS: Record<RestaurantFeature, string> = {
    dine_in: "🍽️ Comer aquí",
    takeout: "🛍️ Para llevar",
    delivery: "🛵 Domicilio",
    loyalty: "⭐ Fidelización",
    promotions: "🏷️ Promociones",
    kitchen_display: "👨‍🍳 Pantalla de cocina",
    carousel_3d: "🎠 Carrusel Arco 3D",
    carousel_h: "↔️ Carrusel horizontal",
    branches: "🏢 Sucursales múltiples",
  };
  const ALL_FEATURES = Object.keys(FEATURE_LABELS) as RestaurantFeature[];

  const [editingRestrictions, setEditingRestrictions] = useState<string | null>(null);
  const [restrictionsDraft, setRestrictionsDraft] = useState<RestaurantFeature[]>([]);

  function openRestrictions(row: RestaurantRow) {
    setRestrictionsDraft(row.restaurant.blockedFeatures ?? []);
    setEditingRestrictions(row.restaurant.id);
  }

  function toggleFeature(f: RestaurantFeature) {
    setRestrictionsDraft((prev) =>
      prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]
    );
  }

  async function saveRestrictions(restaurantId: string) {
    setLoading(restaurantId + "-restrict");
    const res = await fetch("/api/super-admin/restaurants", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: restaurantId, blockedFeatures: restrictionsDraft }),
    });
    setLoading(null);
    if (!res.ok) { alert("Error al guardar restricciones"); return; }
    setLocalRows((prev) => prev.map((r) => r.restaurant.id === restaurantId
      ? { ...r, restaurant: { ...r.restaurant, blockedFeatures: restrictionsDraft } } : r));
    setEditingRestrictions(null);
  }

  function openNotes(row: RestaurantRow) {
    setNotesInput(row.sub.adminNotes ?? "");
    setEditingNotes(row.restaurant.id);
  }

  async function saveNotes(restaurantId: string) {
    setLoading(restaurantId + "-notes");
    const res = await fetch("/api/super-admin/subscriptions", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restaurantId, adminNotes: notesInput }),
    });
    setLoading(null);
    if (!res.ok) { alert("Error al guardar notas"); return; }
    setLocalRows((prev) => prev.map((r) => r.restaurant.id === restaurantId
      ? { ...r, sub: { ...r.sub, adminNotes: notesInput } } : r));
    setEditingNotes(null);
  }

  async function extendSub(row: RestaurantRow, days: number) {
    const restaurantId = row.restaurant.id;
    setLoading(restaurantId + "-extend");
    const res = await fetch("/api/super-admin/subscriptions", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ restaurantId, extendDays: days }) });
    const text = await res.text();
    let json: { ok: boolean; newNextBilling?: string; error?: string } = { ok: false };
    try { json = JSON.parse(text); } catch { /* ignore */ }
    if (!res.ok || !json.ok) {
      alert(`Error al extender suscripción (${res.status}): ${json.error ?? text}`);
      setLoading(null);
      return;
    }
    const newNextBilling = json.newNextBilling ?? (() => {
      const d = new Date(Math.max(Date.now(), new Date(row.sub.nextBilling ?? 0).getTime()));
      d.setDate(d.getDate() + days);
      return d.toISOString();
    })();
    setLocalRows((prev) => prev.map((r) => r.restaurant.id === restaurantId ? { ...r, sub: { ...r.sub, nextBilling: newNextBilling, status: "active" as SubscriptionStatus } } : r));
    setLoading(null);
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-neutral-50">
      {/* Header */}
      <header className="border-b bg-white px-5 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <span className="text-xl font-black text-[#E8552A]">Salur</span>
          <span className="text-neutral-300">|</span>
          <span className="text-sm font-semibold text-neutral-600">Panel de Plataforma</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex gap-1">
            {TABS.map((t) => (
              <button key={t} onClick={() => setTab(t)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${tab === t ? "bg-[#E8552A] text-white" : "text-neutral-500 hover:bg-neutral-100"}`}>
                {t}
              </button>
            ))}
          </div>
          <span className="w-px h-5 bg-neutral-200 mx-1" />
          <form action="/api/auth/logout" method="POST">
            <button type="submit" className="rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-500 hover:bg-neutral-100 transition">
              Cerrar sesión
            </button>
          </form>
        </div>
      </header>

      <div className="mx-auto max-w-6xl p-5 space-y-5">

        {/* ── DASHBOARD ─────────────────────────────────────────────────────── */}
        {tab === "Dashboard" && (
          <>
            <h1 className="text-2xl font-black text-neutral-800">Dashboard</h1>

            {/* KPI grid */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Kpi icon="🏪" label="Total restaurantes" value={String(stats.total)} sub="registrados" />
              <Kpi icon="✅" label="Activos" value={String(stats.active)} sub="en operación" color="text-emerald-600" />
              <Kpi icon="⛔" label="Suspendidos" value={String(stats.suspended)} sub="sin acceso" color="text-red-500" />
              <Kpi icon="🧪" label="En prueba" value={String(stats.trialing)} sub="período trial" color="text-blue-500" />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Kpi icon="📅" label="Suscripciones mes" value={String(stats.monthly)} sub="plan mensual" />
              <Kpi icon="📆" label="Suscripciones año" value={String(stats.annual)} sub="plan anual" />
              <Kpi icon="⚠️" label="Próx. a vencer" value={String(stats.expiring)} sub="≤ 3 días" color="text-amber-600" />
              <Kpi icon="🔴" label="Vencidas" value={String(stats.expired)} sub="sin pago" color="text-red-500" />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-2">
              <Kpi icon="💵" label="MRR estimado" value={formatMoney(mrr, "MXN")} sub="ingresos del mes" color="text-[#E8552A]" large />
              <Kpi icon="📈" label="ARR estimado" value={formatMoney(arr, "MXN")} sub="ingresos anuales" color="text-[#E8552A]" large />
            </div>

            {/* Charts row 1 */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-white p-5 shadow-sm">
                <h3 className="mb-4 font-bold text-neutral-700">Distribución por plan</h3>
                <BarChart data={planDist} />
              </div>
              <div className="rounded-2xl bg-white p-5 shadow-sm">
                <h3 className="mb-4 font-bold text-neutral-700">Suscripciones activas vs vencidas</h3>
                <BarChart data={[
                  { label: "Activas", value: stats.active - stats.expiring, color: "#10b981" },
                  { label: "Próx. vencer", value: stats.expiring, color: "#f59e0b" },
                  { label: "Vencidas", value: stats.expired, color: "#ef4444" },
                  { label: "Suspendidas", value: stats.suspended, color: "#6b7280" },
                  { label: "Trial", value: stats.trialing, color: "#6366f1" },
                ]} />
              </div>
            </div>

            {/* Charts row 2 */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-white p-5 shadow-sm">
                <h3 className="mb-1 font-bold text-neutral-700">Ingresos mensuales por plan</h3>
                <p className="text-xs text-neutral-400 mb-4">MRR real de suscripciones activas</p>
                {mrrByPlan.every((p) => p.value === 0) ? (
                  <p className="text-sm text-neutral-400 text-center py-8">Sin ingresos activos aún</p>
                ) : (
                  <BarChart data={mrrByPlan} format="currency" />
                )}
              </div>
              <div className="rounded-2xl bg-white p-5 shadow-sm">
                <h3 className="mb-1 font-bold text-neutral-700">Crecimiento de restaurantes</h3>
                <p className="text-xs text-neutral-400 mb-4">Acumulado por mes de registro</p>
                {growthData.length === 0 ? (
                  <p className="text-sm text-neutral-400 text-center py-8">Sin datos de registro aún</p>
                ) : (
                  <BarChart data={growthData} />
                )}
              </div>
            </div>

            {/* Alertas */}
            {stats.expiring > 0 && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <p className="font-semibold text-amber-800">⚠️ {stats.expiring} restaurante{stats.expiring > 1 ? "s" : ""} vence{stats.expiring === 1 ? "" : "n"} en los próximos 3 días</p>
                <p className="text-sm text-amber-600 mt-1">Contacta a los propietarios para renovar su suscripción.</p>
                <button onClick={() => setTab("Restaurantes")} className="mt-2 text-sm font-semibold text-amber-700 underline">Ver en Restaurantes →</button>
              </div>
            )}
            {stats.expired > 0 && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
                <p className="font-semibold text-red-700">🔴 {stats.expired} restaurante{stats.expired > 1 ? "s" : ""} con suscripción vencida</p>
                <p className="text-sm text-red-500 mt-1">Tienen 5 días de tolerancia antes de suspensión automática.</p>
              </div>
            )}
          </>
        )}

        {/* ── RESTAURANTES ──────────────────────────────────────────────────── */}
        {tab === "Restaurantes" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl font-black text-neutral-800">Restaurantes</h1>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => { setShowNewModal(true); setNewError(""); }}
                  className="rounded-xl bg-[#E8552A] px-4 py-1.5 text-sm font-bold text-white hover:bg-[#d04420] transition">
                  + Nuevo restaurante
                </button>
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar..." className="rounded-xl border border-neutral-200 px-3 py-1.5 text-sm outline-none focus:border-[#E8552A] w-44" />
                <select value={filterPlan} onChange={(e) => setFilterPlan(e.target.value as PlanId | "all")} className="rounded-xl border border-neutral-200 px-2 py-1.5 text-sm">
                  <option value="all">Todos los planes</option>
                  {PLAN_LIST.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as typeof filterStatus)} className="rounded-xl border border-neutral-200 px-2 py-1.5 text-sm">
                  <option value="all">Todos los estados</option>
                  <option value="active">Activos</option>
                  <option value="expiring">Próx. a vencer</option>
                  <option value="expired">Vencidos</option>
                  <option value="suspended">Suspendidos</option>
                </select>
              </div>
            </div>

            <div className="text-sm text-neutral-500">{filtered.length} de {localRows.length} restaurantes</div>

            <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="bg-neutral-50 text-xs uppercase text-neutral-400 border-b">
                  <tr>
                    <th className="p-3">Restaurante</th>
                    <th className="p-3">Propietario</th>
                    <th className="p-3">Plan</th>
                    <th className="p-3">Período</th>
                    <th className="p-3">Vencimiento</th>
                    <th className="p-3">Estado</th>
                    <th className="p-3">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map((row) => {
                    const { label, color } = subStatusLabel(row.sub, row.restaurant);
                    const expiry = row.sub.nextBilling ? new Date(row.sub.nextBilling).toLocaleDateString("es-MX") : row.sub.trialEnd ? `Trial hasta ${new Date(row.sub.trialEnd).toLocaleDateString("es-MX")}` : "—";
                    return (
                      <tr key={row.restaurant.id} className="hover:bg-neutral-50">
                        <td className="p-3">
                          <a href={`/r/${row.restaurant.slug}`} target="_blank" className="font-semibold text-[#E8552A] hover:underline">{row.restaurant.name}</a>
                          <p className="text-xs text-neutral-400">{row.restaurant.slug}</p>
                        </td>
                        <td className="p-3">
                          <p className="font-medium">{row.ownerName ?? "—"}</p>
                          <p className="text-xs text-neutral-400">{row.ownerEmail ?? "—"}</p>
                        </td>
                        <td className="p-3">
                          <select
                            value={row.sub.plan}
                            onChange={(e) => changePlan(row, e.target.value as PlanId)}
                            disabled={loading === row.restaurant.id + "-plan"}
                            className="rounded-lg border border-neutral-200 px-2 py-1 text-xs"
                          >
                            {PLAN_LIST.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                          </select>
                        </td>
                        <td className="p-3 text-xs text-neutral-500 capitalize">{row.sub.period === "annual" ? "Anual" : "Mensual"}</td>
                        <td className="p-3 text-xs text-neutral-600">
                          {editingDate === row.restaurant.id ? (
                            <div className="flex items-center gap-1">
                              <input type="date" value={dateInput} onChange={(e) => setDateInput(e.target.value)}
                                className="rounded border border-neutral-300 px-1.5 py-0.5 text-xs" />
                              <button onClick={() => saveDateSub(row.restaurant.id)} disabled={loading === row.restaurant.id + "-date"}
                                className="rounded bg-emerald-600 px-2 py-0.5 text-xs font-semibold text-white hover:bg-emerald-700">
                                {loading === row.restaurant.id + "-date" ? "…" : "✓"}
                              </button>
                              <button onClick={() => setEditingDate(null)} className="rounded bg-neutral-200 px-2 py-0.5 text-xs hover:bg-neutral-300">✕</button>
                            </div>
                          ) : (
                            <button onClick={() => openDateEditor(row)} title="Clic para editar fecha"
                              className="text-left hover:text-[#E8552A] hover:underline transition-colors">
                              {expiry}
                            </button>
                          )}
                        </td>
                        <td className="p-3">
                          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${color}`}>{label}</span>
                        </td>
                        <td className="p-3">
                          <div className="flex gap-1 flex-wrap">
                            <button
                              onClick={() => toggleSuspend(row)}
                              disabled={loading === row.restaurant.id}
                              className={`rounded-lg px-2 py-1 text-xs font-semibold transition ${row.restaurant.active ? "bg-red-50 text-red-600 hover:bg-red-100" : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"}`}
                            >
                              {loading === row.restaurant.id ? "…" : row.restaurant.active ? "Suspender" : "Reactivar"}
                            </button>
                            <button
                              onClick={() => extendSub(row, 30)}
                              disabled={loading === row.restaurant.id + "-extend"}
                              className="rounded-lg bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition"
                            >
                              {loading === row.restaurant.id + "-extend" ? "…" : "+30 días"}
                            </button>
                            <button
                              onClick={() => openNotes(row)}
                              className={`rounded-lg px-2 py-1 text-xs font-semibold transition ${row.sub.adminNotes ? "bg-yellow-50 text-yellow-700 hover:bg-yellow-100" : "bg-neutral-100 text-neutral-500 hover:bg-neutral-200"}`}
                            >
                              {row.sub.adminNotes ? "📝 Notas" : "📝 Agregar nota"}
                            </button>
                            <button
                              onClick={() => openRestrictions(row)}
                              className={`rounded-lg px-2 py-1 text-xs font-semibold transition ${(row.restaurant.blockedFeatures?.length ?? 0) > 0 ? "bg-red-50 text-red-700 hover:bg-red-100" : "bg-neutral-100 text-neutral-500 hover:bg-neutral-200"}`}
                            >
                              {(row.restaurant.blockedFeatures?.length ?? 0) > 0 ? `🚫 ${row.restaurant.blockedFeatures!.length} bloqueada(s)` : "🚫 Restricciones"}
                            </button>
                            <button
                              onClick={() => setDeleteConfirm(row.restaurant.id)}
                              disabled={loading === row.restaurant.id + "-delete"}
                              className="rounded-lg bg-neutral-100 px-2 py-1 text-xs font-semibold text-neutral-500 hover:bg-red-50 hover:text-red-600 transition"
                            >
                              {loading === row.restaurant.id + "-delete" ? "…" : "🗑 Eliminar"}
                            </button>
                          </div>
                          {/* Panel de restricciones inline */}
                          {editingRestrictions === row.restaurant.id && (
                            <div className="mt-2 rounded-xl border border-red-200 bg-red-50 p-3">
                              <p className="mb-2 text-xs font-semibold text-red-700">🚫 Funciones bloqueadas para este restaurante</p>
                              <div className="grid grid-cols-2 gap-1.5">
                                {ALL_FEATURES.map((f) => (
                                  <label key={f} className="flex items-center gap-2 cursor-pointer rounded-lg bg-white px-2 py-1.5 border border-red-100 hover:border-red-300 transition">
                                    <input
                                      type="checkbox"
                                      checked={restrictionsDraft.includes(f)}
                                      onChange={() => toggleFeature(f)}
                                      className="accent-red-500"
                                    />
                                    <span className="text-xs text-neutral-700">{FEATURE_LABELS[f]}</span>
                                  </label>
                                ))}
                              </div>
                              <p className="mt-2 text-[10px] text-red-400">Las funciones marcadas quedarán ocultas/desactivadas para el dueño.</p>
                              <div className="mt-2 flex gap-2">
                                <button
                                  onClick={() => saveRestrictions(row.restaurant.id)}
                                  disabled={loading === row.restaurant.id + "-restrict"}
                                  className="rounded-lg bg-red-500 px-3 py-1 text-xs font-bold text-white hover:bg-red-600 transition"
                                >
                                  {loading === row.restaurant.id + "-restrict" ? "Guardando…" : "Guardar"}
                                </button>
                                <button onClick={() => setEditingRestrictions(null)} className="rounded-lg bg-neutral-100 px-3 py-1 text-xs text-neutral-500 hover:bg-neutral-200 transition">
                                  Cancelar
                                </button>
                              </div>
                            </div>
                          )}
                          {/* Panel de notas inline */}
                          {editingNotes === row.restaurant.id && (
                            <div className="mt-2 rounded-xl border border-yellow-200 bg-yellow-50 p-3">
                              <p className="mb-1 text-xs font-semibold text-yellow-700">📝 Nota interna (solo visible para ti)</p>
                              <textarea
                                value={notesInput}
                                onChange={(e) => setNotesInput(e.target.value)}
                                rows={3}
                                placeholder="Ej: Pagó el 15 dic por transferencia BBVA. Próximo cobro: 15 ene."
                                className="w-full rounded-lg border border-yellow-200 bg-white px-3 py-2 text-xs outline-none focus:border-yellow-400 resize-none"
                              />
                              <div className="mt-2 flex gap-2">
                                <button
                                  onClick={() => saveNotes(row.restaurant.id)}
                                  disabled={loading === row.restaurant.id + "-notes"}
                                  className="rounded-lg bg-yellow-500 px-3 py-1 text-xs font-bold text-white hover:bg-yellow-600 transition"
                                >
                                  {loading === row.restaurant.id + "-notes" ? "Guardando…" : "Guardar"}
                                </button>
                                <button onClick={() => setEditingNotes(null)} className="rounded-lg bg-neutral-100 px-3 py-1 text-xs text-neutral-500 hover:bg-neutral-200 transition">
                                  Cancelar
                                </button>
                              </div>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filtered.length === 0 && (
                    <tr><td colSpan={7} className="p-8 text-center text-neutral-400">Sin resultados</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* ── Delete confirmation modal ── */}
            {deleteConfirm && (() => {
              const target = localRows.find((r) => r.restaurant.id === deleteConfirm);
              return (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
                  <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl text-center">
                    <div className="text-4xl mb-3">⚠️</div>
                    <h2 className="text-lg font-black mb-1">¿Eliminar restaurante?</h2>
                    <p className="text-sm text-neutral-500 mb-5">
                      Se eliminará permanentemente <b>{target?.restaurant.name}</b> junto con todo su menú, órdenes y usuarios. Esta acción no se puede deshacer.
                    </p>
                    <div className="flex gap-3">
                      <button
                        onClick={() => deleteRestaurant(deleteConfirm)}
                        className="flex-1 rounded-xl bg-red-600 py-2 text-sm font-bold text-white hover:bg-red-700 transition"
                      >
                        Sí, eliminar
                      </button>
                      <button
                        onClick={() => setDeleteConfirm(null)}
                        className="flex-1 rounded-xl border border-neutral-200 py-2 text-sm text-neutral-600 hover:bg-neutral-50 transition"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* ── New restaurant modal ── */}
            {showNewModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
                <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
                  <h2 className="text-lg font-black mb-4">Nuevo restaurante</h2>
                  <div className="space-y-3 text-sm">
                    <label className="block">
                      <span className="text-xs text-neutral-500 font-medium">Nombre del restaurante *</span>
                      <input value={newForm.name} onChange={(e) => setNewForm((f) => ({ ...f, name: e.target.value, slug: f.slug || e.target.value.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "") }))}
                        className="mt-0.5 w-full rounded-xl border border-neutral-200 px-3 py-2 focus:border-[#E8552A] outline-none" placeholder="Mi Restaurante" />
                    </label>
                    <label className="block">
                      <span className="text-xs text-neutral-500 font-medium">Slug (URL) *</span>
                      <input value={newForm.slug} onChange={(e) => setNewForm((f) => ({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") }))}
                        className="mt-0.5 w-full rounded-xl border border-neutral-200 px-3 py-2 focus:border-[#E8552A] outline-none font-mono text-xs" placeholder="mi-restaurante" />
                    </label>
                    <label className="block">
                      <span className="text-xs text-neutral-500 font-medium">Plan</span>
                      <select value={newForm.plan} onChange={(e) => setNewForm((f) => ({ ...f, plan: e.target.value as PlanId }))}
                        className="mt-0.5 w-full rounded-xl border border-neutral-200 px-3 py-2 focus:border-[#E8552A] outline-none">
                        {PLAN_LIST.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                    </label>
                    <hr className="my-1" />
                    <p className="text-xs text-neutral-400 font-semibold uppercase tracking-wide">Propietario / Admin</p>
                    <label className="block">
                      <span className="text-xs text-neutral-500 font-medium">Nombre</span>
                      <input value={newForm.ownerName} onChange={(e) => setNewForm((f) => ({ ...f, ownerName: e.target.value }))}
                        className="mt-0.5 w-full rounded-xl border border-neutral-200 px-3 py-2 focus:border-[#E8552A] outline-none" placeholder="Juan Pérez" />
                    </label>
                    <label className="block">
                      <span className="text-xs text-neutral-500 font-medium">Email *</span>
                      <input type="email" value={newForm.ownerEmail} onChange={(e) => setNewForm((f) => ({ ...f, ownerEmail: e.target.value }))}
                        className="mt-0.5 w-full rounded-xl border border-neutral-200 px-3 py-2 focus:border-[#E8552A] outline-none" placeholder="juan@restaurante.com" />
                    </label>
                    <label className="block">
                      <span className="text-xs text-neutral-500 font-medium">Contraseña *</span>
                      <input type="text" value={newForm.ownerPassword} onChange={(e) => setNewForm((f) => ({ ...f, ownerPassword: e.target.value }))}
                        className="mt-0.5 w-full rounded-xl border border-neutral-200 px-3 py-2 focus:border-[#E8552A] outline-none font-mono" placeholder="Contraseña inicial" />
                    </label>
                    {newError && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{newError}</p>}
                  </div>
                  <div className="flex gap-2 mt-5">
                    <button onClick={createRestaurant} disabled={newSaving || !newForm.name || !newForm.slug || !newForm.ownerEmail || !newForm.ownerPassword}
                      className="flex-1 rounded-xl bg-[#E8552A] py-2 text-sm font-bold text-white disabled:opacity-50">
                      {newSaving ? "Creando…" : "✓ Crear restaurante"}
                    </button>
                    <button onClick={() => setShowNewModal(false)} className="rounded-xl border border-neutral-200 px-4 py-2 text-sm text-neutral-500 hover:bg-neutral-50">
                      Cancelar
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* ── SUSCRIPCIONES ─────────────────────────────────────────────────── */}
        {tab === "Suscripciones" && (
          <>
            <h1 className="text-2xl font-black text-neutral-800">Suscripciones</h1>
            <div className="grid gap-3 sm:grid-cols-4">
              <Kpi icon="✅" label="Activas" value={String(stats.active)} sub="" color="text-emerald-600" />
              <Kpi icon="⚠️" label="Próx. vencer" value={String(stats.expiring)} sub="≤ 3 días" color="text-amber-600" />
              <Kpi icon="🔴" label="Vencidas" value={String(stats.expired)} sub="" color="text-red-500" />
              <Kpi icon="⛔" label="Suspendidas" value={String(stats.suspended)} sub="" />
            </div>

            <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="bg-neutral-50 text-xs uppercase text-neutral-400 border-b">
                  <tr>
                    <th className="p-3">Restaurante</th>
                    <th className="p-3">Plan</th>
                    <th className="p-3">Inicio</th>
                    <th className="p-3">Vencimiento</th>
                    <th className="p-3">Estado</th>
                    <th className="p-3">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {localRows.map((row) => {
                    const { label, color } = subStatusLabel(row.sub, row.restaurant);
                    const days = daysToExpiry(row.sub);
                    return (
                      <tr key={row.restaurant.id} className={`hover:bg-neutral-50 ${days !== null && days < 0 && days >= -5 ? "bg-orange-50/50" : days !== null && days < -5 ? "bg-red-50/50" : ""}`}>
                        <td className="p-3 font-semibold">{row.restaurant.name}</td>
                        <td className="p-3">{PLAN_LIST.find((p) => p.id === row.sub.plan)?.name}</td>
                        <td className="p-3 text-xs text-neutral-500">{row.sub.trialStart ? new Date(row.sub.trialStart).toLocaleDateString("es-MX") : "—"}</td>
                        <td className="p-3 text-xs text-neutral-600">
                          {editingDate === row.restaurant.id ? (
                            <div className="flex items-center gap-1">
                              <input type="date" value={dateInput} onChange={(e) => setDateInput(e.target.value)}
                                className="rounded border border-neutral-300 px-1.5 py-0.5 text-xs" />
                              <button onClick={() => saveDateSub(row.restaurant.id)} disabled={loading === row.restaurant.id + "-date"}
                                className="rounded bg-emerald-600 px-2 py-0.5 text-xs font-semibold text-white hover:bg-emerald-700">
                                {loading === row.restaurant.id + "-date" ? "…" : "✓"}
                              </button>
                              <button onClick={() => setEditingDate(null)} className="rounded bg-neutral-200 px-2 py-0.5 text-xs hover:bg-neutral-300">✕</button>
                            </div>
                          ) : (
                            <button onClick={() => openDateEditor(row)} title="Clic para editar fecha"
                              className="text-left hover:text-[#E8552A] hover:underline transition-colors">
                              {row.sub.nextBilling ? new Date(row.sub.nextBilling).toLocaleDateString("es-MX") :
                                row.sub.trialEnd ? new Date(row.sub.trialEnd).toLocaleDateString("es-MX") : "—"}
                              {days !== null && (
                                <span className={`ml-1 text-[10px] font-semibold ${days < 0 ? "text-red-500" : days <= 3 ? "text-amber-600" : "text-neutral-400"}`}>
                                  {days < 0 ? `(${-days}d vencida)` : `(${days}d)`}
                                </span>
                              )}
                            </button>
                          )}
                        </td>
                        <td className="p-3"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${color}`}>{label}</span></td>
                        <td className="p-3">
                          <div className="flex gap-1 flex-wrap">
                            <button onClick={() => extendSub(row, 30)} disabled={loading === row.restaurant.id + "-extend"}
                              className="rounded-lg bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100">
                              {loading === row.restaurant.id + "-extend" ? "…" : "+30d"}
                            </button>
                            <button onClick={() => extendSub(row, 365)} disabled={loading === row.restaurant.id + "-extend"}
                              className="rounded-lg bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100">
                              +1 año
                            </button>
                            {(() => {
                              const link = waLink(row);
                              return link
                                ? <a href={link} target="_blank" rel="noopener noreferrer"
                                    title="WhatsApp — aviso de vencimiento"
                                    className="rounded-lg bg-green-50 px-2 py-1 text-xs font-semibold text-green-700 hover:bg-green-100 transition">
                                    📲 Vence
                                  </a>
                                : <span title="Sin teléfono registrado"
                                    className="rounded-lg bg-neutral-100 px-2 py-1 text-xs font-semibold text-neutral-400 cursor-not-allowed">
                                    📲 Vence
                                  </span>;
                            })()}
                            {(() => {
                              const link = waPaymentReminder(row);
                              return link
                                ? <a href={link} target="_blank" rel="noopener noreferrer"
                                    title="WhatsApp — recordatorio de próximo pago"
                                    className="rounded-lg bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition">
                                    💳 Cobro
                                  </a>
                                : <span title="Sin teléfono registrado"
                                    className="rounded-lg bg-neutral-100 px-2 py-1 text-xs font-semibold text-neutral-400 cursor-not-allowed">
                                    💳 Cobro
                                  </span>;
                            })()}
                            {!row.restaurant.active && (
                              <button onClick={() => toggleSuspend(row)} disabled={loading === row.restaurant.id}
                                className="rounded-lg bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100">
                                Reactivar
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="rounded-2xl bg-blue-50 border border-blue-200 p-4 text-sm text-blue-800">
              <p className="font-semibold">📋 Reglas de tolerancia y suspensión</p>
              <ul className="mt-2 space-y-1 text-blue-700 text-xs">
                <li>• Se notifica al propietario <b>3 días antes</b> del vencimiento</li>
                <li>• Al vencer, el restaurante entra en <b>5 días de tolerancia</b> (acceso limitado)</li>
                <li>• Después de 5 días sin pago, la cuenta se <b>suspende automáticamente</b></li>
                <li>• El propietario puede reactivar pagando en cualquier momento</li>
              </ul>
            </div>
          </>
        )}

        {/* ── PLANES ────────────────────────────────────────────────────────── */}
        {tab === "Planes" && (
          <>
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-black text-neutral-800">Planes comerciales</h1>
              {planSaved && <span className="text-sm text-emerald-600 font-semibold">✓ Guardado</span>}
            </div>
            <p className="text-sm text-neutral-500">Haz clic en <b>Editar</b> en cualquier plan para cambiar precios y características.</p>

            <div className="grid gap-4 sm:grid-cols-3">
              {PLAN_LIST.map((p) => {
                const draft = planDraft[p.id];
                const isEditing = editingPlan === p.id;
                const count = localRows.filter((r) => r.sub.plan === p.id).length;
                return (
                  <div key={p.id} className={`rounded-2xl bg-white p-5 shadow-sm border-2 transition ${isEditing ? "border-[#E8552A]" : "border-transparent hover:border-neutral-200"}`}>
                    {/* Header */}
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-lg font-black">{p.name}</h3>
                      <span className="text-xs rounded-full bg-neutral-100 px-2 py-0.5 text-neutral-600">{count} rest.</span>
                    </div>

                    {isEditing ? (
                      /* ── Edit mode ── */
                      <div className="space-y-3 text-sm">
                        <label className="block">
                          <span className="text-xs text-neutral-500 font-medium">Precio mensual (MXN)</span>
                          <input type="number" value={draft.priceMonthly} onChange={(e) => patchDraft(p.id, "priceMonthly", e.target.value)}
                            className="mt-0.5 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm font-bold text-[#E8552A] focus:border-[#E8552A] outline-none" />
                        </label>
                        <label className="block">
                          <span className="text-xs text-neutral-500 font-medium">Precio anual (MXN)</span>
                          <input type="number" value={draft.priceAnnual} onChange={(e) => patchDraft(p.id, "priceAnnual", e.target.value)}
                            className="mt-0.5 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:border-[#E8552A] outline-none" />
                        </label>
                        <label className="block">
                          <span className="text-xs text-neutral-500 font-medium">Máx. productos (vacío = ilimitados)</span>
                          <input type="number" value={draft.maxProducts ?? ""} placeholder="Ilimitados" onChange={(e) => patchDraft(p.id, "maxProducts", e.target.value)}
                            className="mt-0.5 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:border-[#E8552A] outline-none" />
                        </label>
                        <label className="block">
                          <span className="text-xs text-neutral-500 font-medium">Idiomas</span>
                          <input type="number" value={draft.languages} onChange={(e) => patchDraft(p.id, "languages", e.target.value)}
                            className="mt-0.5 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:border-[#E8552A] outline-none" />
                        </label>
                        <label className="flex items-center justify-between">
                          <span className="text-xs text-neutral-500 font-medium">Video</span>
                          <input type="checkbox" checked={draft.video} onChange={(e) => patchDraft(p.id, "video", String(e.target.checked))} className="w-4 h-4 accent-[#E8552A]" />
                        </label>
                        <label className="block">
                          <span className="text-xs text-neutral-500 font-medium">Chatbot</span>
                          <select value={draft.chatbot} onChange={(e) => patchDraft(p.id, "chatbot", e.target.value)}
                            className="mt-0.5 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:border-[#E8552A] outline-none">
                            <option value="none">— Ninguno</option>
                            <option value="basic">Basic</option>
                            <option value="advanced">Advanced</option>
                          </select>
                        </label>
                        <label className="block">
                          <span className="text-xs text-neutral-500 font-medium">Analítica</span>
                          <select value={draft.analytics} onChange={(e) => patchDraft(p.id, "analytics", e.target.value)}
                            className="mt-0.5 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:border-[#E8552A] outline-none">
                            <option value="basic">Basic</option>
                            <option value="full">Full</option>
                            <option value="export">Export</option>
                          </select>
                        </label>
                        <label className="flex items-center justify-between">
                          <span className="text-xs text-neutral-500 font-medium">Dominio propio</span>
                          <input type="checkbox" checked={draft.customDomain} onChange={(e) => patchDraft(p.id, "customDomain", String(e.target.checked))} className="w-4 h-4 accent-[#E8552A]" />
                        </label>
                        <label className="block">
                          <span className="text-xs text-neutral-500 font-medium">Soporte</span>
                          <input type="text" value={draft.support} onChange={(e) => patchDraft(p.id, "support", e.target.value)}
                            className="mt-0.5 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:border-[#E8552A] outline-none" />
                        </label>
                        <div className="flex gap-2 pt-1">
                          <button onClick={() => savePlan(p.id)} disabled={planSaving}
                            className="flex-1 rounded-xl bg-[#E8552A] py-2 text-sm font-bold text-white disabled:opacity-60">
                            {planSaving ? "Guardando…" : "✓ Guardar"}
                          </button>
                          <button onClick={cancelEdit} className="rounded-xl border border-neutral-200 px-4 py-2 text-sm text-neutral-500 hover:bg-neutral-50">
                            Cancelar
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* ── View mode ── */
                      <>
                        <p className="text-2xl font-black text-[#E8552A]">{formatMoney(draft.priceMonthly, "MXN")}<span className="text-sm font-normal text-neutral-400">/mes</span></p>
                        <p className="text-sm text-neutral-400 mb-4">{formatMoney(draft.priceAnnual, "MXN")}/año</p>
                        <div className="space-y-2 text-sm text-neutral-600">
                          <div className="flex justify-between"><span>Productos</span><b>{draft.maxProducts ?? "Ilimitados"}</b></div>
                          <div className="flex justify-between"><span>Idiomas</span><b>{draft.languages}</b></div>
                          <div className="flex justify-between"><span>Video</span><b>{draft.video ? "✓" : "—"}</b></div>
                          <div className="flex justify-between"><span>Chatbot</span><b className="capitalize">{draft.chatbot === "none" ? "—" : draft.chatbot}</b></div>
                          <div className="flex justify-between"><span>Analítica</span><b className="capitalize">{draft.analytics}</b></div>
                          <div className="flex justify-between"><span>Dominio propio</span><b>{draft.customDomain ? "✓" : "—"}</b></div>
                          <div className="flex justify-between"><span>Soporte</span><b>{draft.support}</b></div>
                        </div>
                        <div className="mt-4 flex items-center justify-between">
                          <span className="text-xs text-neutral-400">MRR: <b>{formatMoney(count * draft.priceMonthly, "MXN")}</b></span>
                          <button onClick={() => startEdit(p.id)}
                            className="rounded-lg bg-neutral-100 px-3 py-1 text-xs font-semibold text-neutral-600 hover:bg-neutral-200 transition">
                            ✏️ Editar
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* ── 📋 Leads ── */}
        {tab === "Leads" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-black text-neutral-800">Leads del sitio web</h1>
              <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-700">{leads.length} contactos</span>
            </div>
            {leads.length === 0 ? (
              <div className="rounded-2xl bg-white p-10 text-center text-sm text-neutral-400 shadow-sm">
                Aún no hay leads. Cuando alguien llene el formulario de la landing aparecerán aquí.
              </div>
            ) : (
              <div className="overflow-auto rounded-2xl bg-white shadow-sm">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs font-semibold text-neutral-500">
                      <th className="px-4 py-3">Nombre</th>
                      <th className="px-4 py-3">Restaurante</th>
                      <th className="px-4 py-3">Ciudad</th>
                      <th className="px-4 py-3">WhatsApp</th>
                      <th className="px-4 py-3">Fecha</th>
                      <th className="px-4 py-3"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {leads.map((l) => (
                      <tr key={l.id} className="border-b last:border-0 hover:bg-neutral-50">
                        <td className="px-4 py-3 font-medium">{l.name}</td>
                        <td className="px-4 py-3 text-neutral-600">{l.restaurant_name}</td>
                        <td className="px-4 py-3 text-neutral-500">{l.city || "—"}</td>
                        <td className="px-4 py-3 font-mono text-xs">{l.whatsapp}</td>
                        <td className="px-4 py-3 text-xs text-neutral-400">{new Date(l.created_at).toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" })}</td>
                        <td className="px-4 py-3">
                          <a
                            href={`https://wa.me/${l.whatsapp}?text=${encodeURIComponent(`Hola ${l.name}, vi que te interesa el menú digital para ${l.restaurant_name}. ¿Te puedo dar más información?`)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 transition"
                          >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.136.564 4.133 1.55 5.86L0 24l6.336-1.52A11.942 11.942 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.818a9.818 9.818 0 01-5.004-1.37l-.36-.213-3.76.903.953-3.655-.234-.376A9.818 9.818 0 1112 21.818z"/></svg>
                            Contactar
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── ⚙️ Ajustes ── */}
        {tab === "Ajustes" && (
          <div className="max-w-lg space-y-6">
            <h1 className="text-2xl font-black text-neutral-800">Ajustes de plataforma</h1>

            <div className="rounded-2xl bg-white p-6 shadow-sm space-y-4">
              <div>
                <p className="font-bold text-neutral-800 mb-1">📱 WhatsApp de soporte</p>
                <p className="text-xs text-neutral-500 mb-3">
                  Este número aparece en el botón de contacto cuando un dueño quiere activar una función bloqueada o necesita soporte.
                </p>
                <label className="text-xs font-medium text-neutral-500">Número (solo dígitos, sin +)</label>
                <div className="mt-1 flex items-center gap-2">
                  <span className="rounded-l-xl border border-r-0 border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-neutral-500">+</span>
                  <input
                    type="tel"
                    value={settingsWa}
                    onChange={(e) => { setSettingsWa(e.target.value.replace(/\D/g, "")); setSettingsSaved(false); }}
                    placeholder="526671234567"
                    className="flex-1 rounded-r-xl border border-neutral-200 px-3 py-2 text-sm"
                  />
                </div>
                <p className="mt-1 text-[11px] text-neutral-400">Ejemplo: 526671234567 (código de país + número sin espacios)</p>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  onClick={async () => {
                    setSettingsSaving(true); setSettingsSaved(false);
                    await fetch("/api/super-admin/settings", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ support_whatsapp: settingsWa }),
                    });
                    setSettingsSaving(false); setSettingsSaved(true);
                    setTimeout(() => setSettingsSaved(false), 3000);
                  }}
                  disabled={settingsSaving}
                  className="rounded-xl bg-[#E8552A] px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {settingsSaving ? "Guardando…" : "Guardar"}
                </button>
                {settingsSaved && <span className="text-sm font-semibold text-emerald-600">✓ Guardado</span>}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Kpi({ icon, label, value, sub, color, large }: { icon: string; label: string; value: string; sub: string; color?: string; large?: boolean }) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <div className="text-xl">{icon}</div>
      <div className={`mt-1 font-black ${large ? "text-2xl" : "text-xl"} ${color ?? "text-neutral-800"}`}>{value}</div>
      <div className="text-xs font-semibold text-neutral-600">{label}</div>
      {sub && <div className="text-[11px] text-neutral-400">{sub}</div>}
    </div>
  );
}
