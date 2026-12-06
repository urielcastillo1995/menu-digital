import Link from "next/link";
import { PLAN_LIST } from "@/lib/plans";
import { getRestaurants } from "@/lib/data";
import { formatMoney } from "@/lib/currency";
import { isDemoMode } from "@/lib/env";

export default async function Home() {
  const restaurants = await getRestaurants();
  const demo = restaurants[0];

  return (
    <main className="min-h-screen bg-[#faf8f5] text-neutral-900">
      {/* Nav */}
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <span className="text-lg font-black tracking-tight">🍽️ Salur</span>
        <nav className="flex items-center gap-3 text-sm">
          <Link href="/admin" className="text-neutral-600 hover:text-neutral-900">Panel</Link>
          <Link href="/super-admin" className="hidden text-neutral-600 hover:text-neutral-900 sm:block">Plataforma</Link>
          {demo && (
            <Link href={`/r/${demo.slug}`} className="rounded-full bg-[#E8552A] px-4 py-1.5 font-semibold text-white">
              Ver demo
            </Link>
          )}
        </nav>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-5xl px-5 pt-10 pb-16 text-center">
        {isDemoMode && (
          <span className="mb-4 inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800">
            ⚙️ Modo demo — corriendo con datos de ejemplo, sin llaves configuradas
          </span>
        )}
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.25em] text-[#E8552A]">
          Descubre, elige y disfruta
        </p>
        <h1 className="mx-auto max-w-3xl text-4xl font-black leading-tight sm:text-5xl">
          El menú digital que <span className="text-[#E8552A]">vende más</span> desde la mesa.
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-neutral-600">
          Menú mobile-first con foto y video, filtros dietéticos, 5 idiomas, convertidor de moneda,
          asistente de IA y pago desde el teléfono. Tú recibes el dinero en tu cuenta.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          {demo && (
            <Link href={`/r/${demo.slug}?mesa=5`} className="rounded-full bg-[#E8552A] px-6 py-3 font-semibold text-white shadow">
              Probar como comensal →
            </Link>
          )}
          <Link href="/admin" className="rounded-full border border-neutral-300 px-6 py-3 font-semibold">
            Entrar al panel
          </Link>
        </div>
      </section>

      {/* Value props */}
      <section className="mx-auto grid max-w-5xl gap-4 px-5 sm:grid-cols-3">
        {[
          ["📱", "Para el comensal", "Explora, filtra por dieta, pregunta a la IA, ordena y paga sin esperar al mesero."],
          ["🏪", "Para el restaurante", "Actualiza menú y precios en segundos, vende con upselling y recibe el dinero directo."],
          ["💳", "Para la plataforma", "Ingreso recurrente por suscripción, bajo costo marginal, diferenciadores premium."],
        ].map(([icon, title, desc]) => (
          <div key={title} className="rounded-2xl bg-white p-5 shadow-sm">
            <div className="text-3xl">{icon}</div>
            <h3 className="mt-2 font-bold">{title}</h3>
            <p className="mt-1 text-sm text-neutral-600">{desc}</p>
          </div>
        ))}
      </section>

      {/* Plans */}
      <section className="mx-auto max-w-5xl px-5 py-16">
        <h2 className="text-center text-2xl font-bold">Planes</h2>
        <p className="mt-1 text-center text-sm text-neutral-500">Prueba gratis 10 días con acceso al plan Pro. Precios tentativos (MXN).</p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {PLAN_LIST.map((p) => (
            <div key={p.id} className={`rounded-3xl border bg-white p-6 ${p.id === "pro" ? "border-[#E8552A] shadow-lg" : "border-neutral-200"}`}>
              {p.id === "pro" && <span className="mb-2 inline-block rounded-full bg-[#E8552A] px-2 py-0.5 text-xs font-semibold text-white">Más popular</span>}
              <h3 className="text-lg font-bold">{p.name}</h3>
              <p className="mt-1 text-3xl font-black">{formatMoney(p.priceMonthly, "MXN")}<span className="text-sm font-normal text-neutral-400">/mes</span></p>
              <p className="text-xs text-neutral-400">o {formatMoney(p.priceAnnual, "MXN")}/año</p>
              <ul className="mt-4 space-y-2 text-sm">
                <li>{p.maxProducts === null ? "Productos ilimitados" : `Hasta ${p.maxProducts} productos`}</li>
                <li>{p.video ? "✅ Video por producto" : "— Sin video"}</li>
                <li>{p.languages} idiomas</li>
                <li>{p.currencyConverter ? "✅ Convertidor de moneda" : "— Sin convertidor"}</li>
                <li>Chatbot IA: {p.chatbot === "none" ? "—" : p.chatbot}</li>
                <li>Analítica: {p.analytics}</li>
                <li>{p.customDomain ? "✅ Dominio propio" : "— Subdominio"}</li>
                <li>Soporte {p.support}</li>
              </ul>
              <Link href="/admin" className={`mt-5 block rounded-full py-2.5 text-center text-sm font-semibold ${p.id === "pro" ? "bg-[#E8552A] text-white" : "border border-neutral-300"}`}>
                Empezar prueba
              </Link>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t py-8 text-center text-xs text-neutral-400">
        Salur · Descubre, elige y disfruta · Menú digital para restaurantes
      </footer>
    </main>
  );
}
