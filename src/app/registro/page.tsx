"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { PLAN_LIST } from "@/lib/plans";
import type { PlanId } from "@/lib/types";

const FEATURES: Record<PlanId, string[]> = {
  basico: ["Hasta 30 platillos", "2 idiomas", "Código QR", "Pedidos en línea", "Soporte por email"],
  pro: ["Platillos ilimitados", "5 idiomas", "Videos en platillos", "Chatbot IA básico", "Análisis completo", "Soporte prioritario"],
  premium: ["Todo lo de Pro", "Múltiples sucursales", "Chatbot IA avanzado", "Dominio personalizado", "Exportar reportes", "Soporte dedicado"],
};

export default function RegistroPage() {
  const router = useRouter();
  const [step, setStep] = useState<"plan" | "datos">("plan");
  const [plan, setPlan] = useState<PlanId>("pro");
  const [period, setPeriod] = useState<"monthly" | "annual">("monthly");
  const [form, setForm] = useState({ restaurantName: "", slug: "", ownerName: "", email: "", password: "", confirm: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function slugify(name: string) {
    return name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  function handleNameChange(name: string) {
    setForm((f) => ({ ...f, restaurantName: name, slug: slugify(name) }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirm) { setError("Las contraseñas no coinciden."); return; }
    if (form.password.length < 8) { setError("La contraseña debe tener al menos 8 caracteres."); return; }
    if (!form.slug) { setError("Escribe el nombre del restaurante."); return; }
    setLoading(true);
    try {
      const res = await fetch("/api/registro", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, plan, period }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Ocurrió un error."); return; }
      router.push("/admin");
    } catch {
      setError("Error de conexión. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  const selectedPlan = PLAN_LIST.find((p) => p.id === plan)!;
  const price = period === "annual" ? selectedPlan.priceAnnual : selectedPlan.priceMonthly;
  const priceLabel = period === "annual" ? `$${price.toLocaleString()}/año` : `$${price.toLocaleString()}/mes`;

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-amber-50">
      {/* Header */}
      <header className="border-b bg-white/80 backdrop-blur px-4 py-3 flex items-center justify-between">
        <Link href="/" className="text-xl font-black text-orange-500">Salur</Link>
        <span className="text-sm text-neutral-500">¿Ya tienes cuenta? <Link href="/admin" className="text-orange-500 font-semibold">Entrar</Link></span>
      </header>

      <div className="mx-auto max-w-4xl px-4 py-10">
        {/* Título */}
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-black text-neutral-800">Crea tu menú digital</h1>
          <p className="mt-2 text-neutral-500">En minutos, sin tarjeta de crédito para empezar.</p>
        </div>

        {step === "plan" ? (
          <>
            {/* Toggle mensual/anual */}
            <div className="mb-6 flex justify-center">
              <div className="flex rounded-full border bg-white p-1 text-sm">
                <button onClick={() => setPeriod("monthly")} className={`rounded-full px-4 py-1.5 font-medium transition ${period === "monthly" ? "bg-orange-500 text-white" : "text-neutral-500"}`}>Mensual</button>
                <button onClick={() => setPeriod("annual")} className={`rounded-full px-4 py-1.5 font-medium transition ${period === "annual" ? "bg-orange-500 text-white" : "text-neutral-500"}`}>
                  Anual <span className="ml-1 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] text-emerald-700 font-bold">2 meses gratis</span>
                </button>
              </div>
            </div>

            {/* Cards de planes */}
            <div className="grid gap-4 sm:grid-cols-3">
              {PLAN_LIST.map((p) => {
                const prc = period === "annual" ? p.priceAnnual : p.priceMonthly;
                const isSelected = plan === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => setPlan(p.id as PlanId)}
                    className={`rounded-3xl border-2 p-5 text-left transition ${isSelected ? "border-orange-500 bg-white shadow-lg" : "border-transparent bg-white/60 hover:bg-white"}`}
                  >
                    {p.id === "pro" && (
                      <span className="mb-2 inline-block rounded-full bg-orange-500 px-2.5 py-0.5 text-[11px] font-bold text-white">MÁS POPULAR</span>
                    )}
                    <div className="text-lg font-black text-neutral-800">{p.name}</div>
                    <div className="mt-1 text-2xl font-black text-orange-500">
                      ${prc.toLocaleString()}
                      <span className="text-sm font-normal text-neutral-400">/{period === "annual" ? "año" : "mes"}</span>
                    </div>
                    <ul className="mt-3 space-y-1.5">
                      {FEATURES[p.id as PlanId].map((f) => (
                        <li key={f} className="flex items-start gap-1.5 text-sm text-neutral-600">
                          <span className="mt-0.5 text-orange-400">✓</span> {f}
                        </li>
                      ))}
                    </ul>
                    <div className={`mt-4 rounded-full py-2 text-center text-sm font-bold transition ${isSelected ? "bg-orange-500 text-white" : "bg-orange-50 text-orange-500"}`}>
                      {isSelected ? "✓ Seleccionado" : "Elegir"}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-8 text-center">
              <button
                onClick={() => setStep("datos")}
                className="rounded-full bg-orange-500 px-8 py-3 text-base font-bold text-white shadow-lg hover:bg-orange-600 transition"
              >
                Continuar con {selectedPlan.name} — {priceLabel} →
              </button>
              <p className="mt-3 text-xs text-neutral-400">Puedes cancelar en cualquier momento. Sin permanencia.</p>
            </div>
          </>
        ) : (
          /* Formulario de datos */
          <div className="mx-auto max-w-md">
            <button onClick={() => setStep("plan")} className="mb-4 flex items-center gap-1 text-sm text-neutral-500 hover:text-orange-500">
              ← Cambiar plan
            </button>

            {/* Resumen del plan elegido */}
            <div className="mb-6 flex items-center justify-between rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3">
              <div>
                <div className="text-sm font-bold text-orange-700">Plan {selectedPlan.name}</div>
                <div className="text-xs text-orange-500">{priceLabel}</div>
              </div>
              <button onClick={() => setStep("plan")} className="text-xs text-orange-400 underline">cambiar</button>
            </div>

            <form onSubmit={submit} className="space-y-4">
              <div className="rounded-3xl bg-white p-6 shadow-sm space-y-4">
                <h2 className="font-bold text-neutral-700">Tu restaurante</h2>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-neutral-500 uppercase tracking-wide">Nombre del restaurante *</label>
                  <input
                    required
                    value={form.restaurantName}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="Ej: Tacos El Güero"
                    className="w-full rounded-xl border border-neutral-200 px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-neutral-500 uppercase tracking-wide">URL de tu menú</label>
                  <div className="flex items-center rounded-xl border border-neutral-200 px-3 py-2.5 text-sm">
                    <span className="text-neutral-400 shrink-0">salur.app/r/</span>
                    <input
                      required
                      value={form.slug}
                      onChange={(e) => setForm((f) => ({ ...f, slug: slugify(e.target.value) }))}
                      placeholder="tacos-el-guero"
                      className="ml-1 flex-1 outline-none text-orange-600 font-semibold"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-3xl bg-white p-6 shadow-sm space-y-4">
                <h2 className="font-bold text-neutral-700">Tu cuenta</h2>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-neutral-500 uppercase tracking-wide">Tu nombre *</label>
                  <input
                    required
                    value={form.ownerName}
                    onChange={(e) => setForm((f) => ({ ...f, ownerName: e.target.value }))}
                    placeholder="Ej: Carlos García"
                    className="w-full rounded-xl border border-neutral-200 px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-neutral-500 uppercase tracking-wide">Correo electrónico *</label>
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder="correo@ejemplo.com"
                    className="w-full rounded-xl border border-neutral-200 px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-neutral-500 uppercase tracking-wide">Contraseña *</label>
                  <input
                    required
                    type="password"
                    value={form.password}
                    onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                    placeholder="Mínimo 8 caracteres"
                    className="w-full rounded-xl border border-neutral-200 px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-neutral-500 uppercase tracking-wide">Confirmar contraseña *</label>
                  <input
                    required
                    type="password"
                    value={form.confirm}
                    onChange={(e) => setForm((f) => ({ ...f, confirm: e.target.value }))}
                    placeholder="Repite tu contraseña"
                    className="w-full rounded-xl border border-neutral-200 px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-full bg-orange-500 py-3.5 text-base font-bold text-white shadow-lg hover:bg-orange-600 disabled:opacity-50 transition"
              >
                {loading ? "Creando tu cuenta…" : `Crear cuenta — ${priceLabel}`}
              </button>
              <p className="text-center text-xs text-neutral-400">
                Al registrarte aceptas los <span className="underline cursor-pointer">Términos de servicio</span> y la <span className="underline cursor-pointer">Política de privacidad</span>.
              </p>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
