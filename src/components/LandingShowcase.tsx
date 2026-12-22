"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

type Section = "menu" | "pedidos" | "tipos" | "fidelizacion" | "cocina";

const SECTIONS: { id: Section; label: string; icon: string; color: string }[] = [
  { id: "menu", label: "Menú Digital", icon: "🍽️", color: "#E8552A" },
  { id: "pedidos", label: "Gestión de Pedidos", icon: "📦", color: "#7C3AED" },
  { id: "tipos", label: "Tipos de Pedido", icon: "🛵", color: "#0891B2" },
  { id: "fidelizacion", label: "Fidelización", icon: "⭐", color: "#D97706" },
  { id: "cocina", label: "Cocina", icon: "👨‍🍳", color: "#059669" },
];

/* ─── Mini MockUp components ─── */

function PhoneFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative mx-auto w-[260px] rounded-[2rem] border-[6px] border-neutral-800 bg-neutral-800 shadow-2xl">
      <div className="absolute left-1/2 top-2 h-2 w-16 -translate-x-1/2 rounded-full bg-neutral-700" />
      <div className="h-[500px] overflow-hidden rounded-[1.5rem] bg-black">
        {children}
      </div>
    </div>
  );
}

function BrowserFrame({ children, url }: { children: React.ReactNode; url: string }) {
  return (
    <div className="mx-auto w-full max-w-lg overflow-hidden rounded-xl border border-neutral-200 shadow-xl">
      <div className="flex items-center gap-2 border-b border-neutral-200 bg-neutral-50 px-3 py-2">
        <span className="h-3 w-3 rounded-full bg-red-400" />
        <span className="h-3 w-3 rounded-full bg-yellow-400" />
        <span className="h-3 w-3 rounded-full bg-green-400" />
        <span className="ml-2 flex-1 rounded bg-white px-2 py-0.5 text-xs text-neutral-400 border border-neutral-200">{url}</span>
      </div>
      <div className="bg-white">{children}</div>
    </div>
  );
}

/* ─── SECTION: Menú Digital ─── */
function MenuSection() {
  const [activecat, setActivecat] = useState(0);
  const cats = ["TODOS", "TACOS", "BEBIDAS", "POSTRES"];
  const products = [
    { name: "Tacos al Pastor", desc: "Cerdo marinado, piña, cilantro", price: "$185", emoji: "🌮" },
    { name: "Bowl de la Huerta", desc: "Arroz, frijol, aguacate, pico", price: "$155", emoji: "🥗" },
    { name: "Pizza Hawaiana", desc: "Jamón, piña, queso mozzarella", price: "$210", emoji: "🍕" },
  ];
  return (
    <div className="flex flex-col gap-6 md:flex-row items-center">
      <PhoneFrame>
        <div className="h-full overflow-y-auto" style={{ background: "#0a0a0a" }}>
          {/* Category bar */}
          <div className="sticky top-0 z-10 flex gap-2 overflow-x-auto px-3 py-3" style={{ background: "#111" }}>
            {cats.map((c, i) => (
              <button key={c} onClick={() => setActivecat(i)}
                className="shrink-0 rounded-full px-3 py-1 text-xs font-bold transition-all"
                style={{ background: i === activecat ? "#E8552A" : "rgba(255,255,255,0.1)", color: i === activecat ? "#fff" : "#aaa" }}>
                {c}
              </button>
            ))}
          </div>
          {/* Banner */}
          <div className="mx-3 mb-3 h-24 rounded-xl flex items-center justify-center text-4xl" style={{ background: "linear-gradient(135deg,#E8552A,#c43d1a)" }}>
            🏪
          </div>
          {/* Products */}
          <div className="space-y-2 px-3 pb-4">
            {products.map((p) => (
              <div key={p.name} className="flex items-center gap-3 rounded-xl p-3" style={{ background: "#1a1a1a" }}>
                <div className="h-14 w-14 shrink-0 rounded-lg flex items-center justify-center text-2xl" style={{ background: "#2a2a2a" }}>{p.emoji}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{p.name}</p>
                  <p className="text-[10px] text-neutral-400 truncate">{p.desc}</p>
                  <p className="text-xs font-bold" style={{ color: "#E8552A" }}>{p.price}</p>
                </div>
                <button className="h-7 w-7 shrink-0 rounded-full flex items-center justify-center text-white text-sm font-bold" style={{ background: "#E8552A" }}>+</button>
              </div>
            ))}
          </div>
          {/* Cart bar */}
          <div className="sticky bottom-0 mx-3 mb-3 rounded-xl px-4 py-3 flex items-center justify-between" style={{ background: "#E8552A" }}>
            <span className="text-xs font-bold text-white">🛒 2 productos</span>
            <span className="text-xs font-bold text-white">$340 →</span>
          </div>
        </div>
      </PhoneFrame>
      <div className="flex-1 space-y-4">
        <h3 className="text-xl font-bold text-neutral-900">Menú mobile-first que enamora</h3>
        {[
          ["🎡", "Carrusel y arco 3D", "Categorías con efecto 3D y zoom al producto central"],
          ["🎨", "Personalización total", "Colores, tipografía, fondos y animaciones configurables desde el panel"],
          ["🌍", "5 idiomas + divisas", "El cliente elige su idioma y moneda en tiempo real"],
          ["💬", "WhatsApp directo", "Botón flotante que conecta al cliente con el restaurante"],
        ].map(([icon, title, desc]) => (
          <div key={title} className="flex items-start gap-3">
            <span className="text-2xl">{icon}</span>
            <div>
              <p className="font-semibold text-neutral-800">{title}</p>
              <p className="text-sm text-neutral-500">{desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── SECTION: Gestión de Pedidos ─── */
function PedidosSection() {
  const orders = [
    { id: "#042", table: "Mesa 5", items: "2× Tacos, 1× Agua", total: "$370", status: "Preparando", color: "#F59E0B" },
    { id: "#041", table: "Para llevar – Juan", items: "1× Pizza Hawaiana (Grande)", total: "$210", status: "Listo", color: "#10B981" },
    { id: "#040", table: "Domicilio – Calle 33", items: "3× Tacos, 2× Agua", total: "$595", status: "En camino", color: "#7C3AED" },
  ];
  return (
    <div className="flex flex-col gap-6 md:flex-row items-center">
      <BrowserFrame url="menudigital.app/admin/caja">
        <div className="p-4 space-y-3" style={{ minHeight: 420 }}>
          <div className="flex items-center justify-between mb-2">
            <p className="font-bold text-neutral-800">Pedidos activos</p>
            <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-700">3 en curso</span>
          </div>
          {orders.map((o) => (
            <div key={o.id} className="rounded-xl border border-neutral-100 p-3">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-bold text-neutral-500">{o.id}</p>
                  <p className="font-semibold text-sm text-neutral-800">{o.table}</p>
                  <p className="text-xs text-neutral-400 mt-0.5">{o.items}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-sm text-neutral-800">{o.total}</p>
                  <span className="text-xs font-semibold rounded-full px-2 py-0.5 mt-1 inline-block" style={{ background: o.color + "20", color: o.color }}>{o.status}</span>
                </div>
              </div>
              <div className="flex gap-2 mt-2">
                <button className="flex-1 rounded-lg py-1.5 text-xs font-semibold border border-neutral-200 text-neutral-600">Ver detalle</button>
                <button className="flex-1 rounded-lg py-1.5 text-xs font-semibold text-white" style={{ background: o.color }}>
                  {o.status === "Preparando" ? "Marcar listo" : o.status === "Listo" ? "Avisar WhatsApp" : "Entregado"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </BrowserFrame>
      <div className="flex-1 space-y-4">
        <h3 className="text-xl font-bold text-neutral-900">Control total de cada pedido</h3>
        {[
          ["📱", "Tiempo real", "Los pedidos llegan instantáneamente al panel sin recargar la página"],
          ["🔔", "Aviso por WhatsApp", "Un clic para avisar al cliente que su pedido está listo o en camino"],
          ["👨‍🍳", "Vista de cocina", "Pantalla exclusiva para cocina con solo lo que necesitan ver"],
          ["📊", "Historial completo", "Registro de todos los pedidos con filtros y exportación"],
        ].map(([icon, title, desc]) => (
          <div key={title} className="flex items-start gap-3">
            <span className="text-2xl">{icon}</span>
            <div>
              <p className="font-semibold text-neutral-800">{title}</p>
              <p className="text-sm text-neutral-500">{desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── SECTION: Tipos de Pedido ─── */
function TiposSection() {
  const tipos = [
    { icon: "🪑", title: "Comer aquí", desc: "Cliente escanea QR en mesa, pide y paga desde su celular. Sin esperar al mesero.", tag: "QR Mesa", color: "#E8552A" },
    { icon: "🥡", title: "Para llevar", desc: "Cliente ordena desde el menú digital o en mostrador. Paga y recoge cuando esté listo.", tag: "Takeout", color: "#7C3AED" },
    { icon: "🛵", title: "Domicilio", desc: "Pedido con dirección, costo de envío configurable y seguimiento por WhatsApp.", tag: "Delivery", color: "#0891B2" },
    { icon: "🖥️", title: "Punto de venta", desc: "El mesero o cajero toma el pedido desde el panel. Imprime ticket o cobra directamente.", tag: "Caja POS", color: "#059669" },
  ];
  return (
    <div className="space-y-6">
      <div className="text-center">
        <h3 className="text-xl font-bold text-neutral-900">Un solo sistema para todos tus flujos</h3>
        <p className="text-sm text-neutral-500 mt-1">Activa solo los tipos de pedido que uses en tu restaurante</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {tipos.map((t) => (
          <div key={t.title} className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm">
            <div className="flex items-start gap-4">
              <div className="h-12 w-12 shrink-0 rounded-xl flex items-center justify-center text-2xl" style={{ background: t.color + "15" }}>
                {t.icon}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <p className="font-bold text-neutral-800">{t.title}</p>
                  <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ background: t.color + "20", color: t.color }}>{t.tag}</span>
                </div>
                <p className="text-sm text-neutral-500">{t.desc}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-neutral-100 bg-neutral-50 p-4 text-center">
        <p className="text-sm text-neutral-600">
          Cada tipo de pedido tiene su propio flujo — el cliente lo ve adaptado, cocina lo recibe organizado.
        </p>
      </div>
    </div>
  );
}

/* ─── SECTION: Fidelización ─── */
function FidelizacionSection() {
  const [stars, setStars] = useState(340);
  return (
    <div className="flex flex-col gap-6 md:flex-row items-center">
      <PhoneFrame>
        <div className="h-full overflow-y-auto" style={{ background: "#0a0a0a" }}>
          <div className="p-4 space-y-3">
            {/* Header */}
            <div className="text-center pt-2">
              <div className="text-3xl mb-1">⭐</div>
              <p className="text-white font-bold text-sm">Mis puntos</p>
              <p className="text-3xl font-black" style={{ color: "#F59E0B" }}>{stars.toLocaleString()}</p>
              <p className="text-xs text-neutral-400">pts acumulados</p>
            </div>
            {/* Progress to reward */}
            <div className="rounded-xl p-3" style={{ background: "#1a1a1a" }}>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-neutral-400">Próxima recompensa</span>
                <span className="text-white font-bold">500 pts</span>
              </div>
              <div className="h-2 rounded-full bg-neutral-700">
                <div className="h-2 rounded-full transition-all" style={{ width: `${Math.min(100, (stars / 500) * 100)}%`, background: "#F59E0B" }} />
              </div>
              <p className="text-xs text-neutral-400 mt-1">{Math.max(0, 500 - stars)} puntos para un taco gratis 🌮</p>
            </div>
            {/* Stamp card */}
            <div className="rounded-xl p-3" style={{ background: "#1a1a1a" }}>
              <p className="text-xs text-white font-bold mb-2">🎟 Tarjeta de sellos</p>
              <div className="grid grid-cols-5 gap-1.5">
                {Array.from({ length: 10 }, (_, i) => (
                  <div key={i} className="h-7 w-7 rounded-full flex items-center justify-center text-xs" style={{ background: i < 7 ? "#E8552A" : "rgba(255,255,255,0.1)", color: i < 7 ? "white" : "#555" }}>
                    {i < 7 ? "✓" : "○"}
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-neutral-400 mt-1.5">3 sellos más = café gratis ☕</p>
            </div>
            {/* Coupon */}
            <div className="rounded-xl border p-3 flex items-center gap-2" style={{ background: "#1a1a1a", borderColor: "#E8552A33", borderStyle: "dashed" }}>
              <span className="text-xl">🎉</span>
              <div>
                <p className="text-xs text-white font-bold">¡Feliz cumpleaños!</p>
                <p className="text-[10px] text-neutral-400">20% de descuento hoy</p>
              </div>
              <span className="ml-auto text-xs font-bold" style={{ color: "#E8552A" }}>Usar</span>
            </div>
            {/* Add points btn */}
            <button onClick={() => setStars(s => s + 50)} className="w-full rounded-xl py-2 text-xs font-bold text-white" style={{ background: "#E8552A" }}>
              + Simular compra (+50 pts)
            </button>
          </div>
        </div>
      </PhoneFrame>
      <div className="flex-1 space-y-4">
        <h3 className="text-xl font-bold text-neutral-900">Clientes que regresan solos</h3>
        {[
          ["⭐", "Sistema de puntos", "Por cada compra acumulan puntos canjeables por productos o descuentos"],
          ["🎟", "Tarjeta de sellos", "La clásica tarjeta de sellos, ahora digital. 100% automática"],
          ["🎁", "Cupones y ofertas", "Crea cupones por cumpleaños, primera visita o visita frecuente"],
          ["🏆", "Niveles VIP", "Bronce, Plata y Oro — beneficios exclusivos para tus mejores clientes"],
        ].map(([icon, title, desc]) => (
          <div key={title} className="flex items-start gap-3">
            <span className="text-2xl">{icon}</span>
            <div>
              <p className="font-semibold text-neutral-800">{title}</p>
              <p className="text-sm text-neutral-500">{desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── SECTION: Cocina ─── */
function CocinaSection() {
  const [orders, setOrders] = useState([
    { id: "#042", table: "Mesa 5", time: "14:32", items: ["2× Tacos al Pastor", "1× Agua Fresca"], status: "pending" as "pending" | "ready" },
    { id: "#041", table: "Para llevar – Juan", time: "14:28", items: ["1× Pizza Hawaiana (Grande)"], status: "pending" as "pending" | "ready" },
    { id: "#040", table: "Domicilio – Calle 33", time: "14:15", items: ["3× Tacos al Pastor", "2× Agua Fresca"], status: "ready" as "pending" | "ready" },
  ]);
  function markReady(id: string) {
    setOrders(os => os.map(o => o.id === id ? { ...o, status: "ready" as const } : o));
  }
  return (
    <div className="flex flex-col gap-6 md:flex-row items-center">
      <BrowserFrame url="menudigital.app/admin/cocina">
        <div className="p-4 grid grid-cols-1 gap-3" style={{ minHeight: 420, background: "#0f0f0f" }}>
          <div className="flex items-center justify-between mb-1">
            <p className="font-bold text-white text-sm">👨‍🍳 Vista de cocina</p>
            <span className="text-xs text-neutral-400">{new Date().toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}</span>
          </div>
          {orders.map((o) => (
            <div key={o.id} className="rounded-xl p-3 border" style={{ background: o.status === "ready" ? "#052e1620" : "#1a1a1a", borderColor: o.status === "ready" ? "#059669" : "#333" }}>
              <div className="flex items-center justify-between mb-2">
                <div>
                  <span className="text-xs font-bold text-neutral-400">{o.id}</span>
                  <p className="text-sm font-bold text-white">{o.table}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-neutral-400">{o.time}</p>
                  {o.status === "ready" && <span className="text-xs font-bold text-emerald-400">✓ Listo</span>}
                </div>
              </div>
              <ul className="space-y-0.5 mb-2">
                {o.items.map(it => (
                  <li key={it} className="text-xs text-neutral-300">• {it}</li>
                ))}
              </ul>
              {o.status === "pending" && (
                <button onClick={() => markReady(o.id)} className="w-full rounded-lg py-1.5 text-xs font-bold text-white" style={{ background: "#059669" }}>
                  Marcar como listo
                </button>
              )}
            </div>
          ))}
        </div>
      </BrowserFrame>
      <div className="flex-1 space-y-4">
        <h3 className="text-xl font-bold text-neutral-900">Cocina siempre en control</h3>
        {[
          ["📺", "Pantalla exclusiva", "Vista limpia solo con los pedidos activos, optimizada para cocina"],
          ["🔔", "Alertas sonoras", "Suena cuando llega un pedido nuevo — sin perder ninguno"],
          ["✅", "Un clic = listo", "El mesero ve al instante cuando cocina marca el pedido como terminado"],
          ["📋", "Por orden de llegada", "Los pedidos se muestran del más antiguo al más reciente automáticamente"],
        ].map(([icon, title, desc]) => (
          <div key={title} className="flex items-start gap-3">
            <span className="text-2xl">{icon}</span>
            <div>
              <p className="font-semibold text-neutral-800">{title}</p>
              <p className="text-sm text-neutral-500">{desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── MAIN COMPONENT ─── */
export default function LandingShowcase({ demoSlug }: { demoSlug?: string }) {
  const [active, setActive] = useState<Section>("menu");
  const [animKey, setAnimKey] = useState(0);

  function changeSection(id: Section) {
    setActive(id);
    setAnimKey(k => k + 1);
  }

  const activeSection = SECTIONS.find(s => s.id === active)!;

  return (
    <main className="min-h-screen bg-[#faf8f5] text-neutral-900">
      {/* Nav */}
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <span className="text-lg font-black tracking-tight">🍽️ MenuDigital</span>
        <nav className="flex items-center gap-3 text-sm">
          <Link href="/admin/login" className="text-neutral-600 hover:text-neutral-900">Panel</Link>
          {demoSlug && (
            <Link href={`/r/${demoSlug}`} className="rounded-full px-4 py-1.5 font-semibold text-white" style={{ background: "#E8552A" }}>
              Ver demo →
            </Link>
          )}
        </nav>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-5xl px-5 pt-10 pb-14 text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-orange-50 border border-orange-100 px-4 py-1.5">
          <span className="h-2 w-2 rounded-full animate-pulse" style={{ background: "#E8552A" }} />
          <span className="text-xs font-semibold text-orange-700">14 días gratis · Sin tarjeta requerida</span>
        </div>
        <h1 className="mx-auto max-w-3xl text-4xl font-black leading-tight sm:text-5xl">
          El menú digital que <span style={{ color: "#E8552A" }}>lo tiene todo</span> en un solo plan
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-neutral-500 text-base">
          Menú interactivo, gestión de pedidos, cocina, fidelización y más — desde <strong>$599/mes</strong> sin contratos.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/registro" className="rounded-full px-6 py-3 font-bold text-white shadow-lg" style={{ background: "#E8552A" }}>
            Comenzar gratis →
          </Link>
          {demoSlug && (
            <Link href={`/r/${demoSlug}?mesa=5`} className="rounded-full border border-neutral-300 bg-white px-6 py-3 font-semibold text-neutral-700">
              Ver menú de ejemplo
            </Link>
          )}
        </div>
      </section>

      {/* Feature showcase */}
      <section className="mx-auto max-w-5xl px-5 pb-16">
        {/* Tabs */}
        <div className="mb-8 flex flex-wrap justify-center gap-2">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              onClick={() => changeSection(s.id)}
              className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-all"
              style={{
                background: active === s.id ? s.color : "white",
                color: active === s.id ? "white" : "#555",
                border: `1.5px solid ${active === s.id ? s.color : "#e5e7eb"}`,
                boxShadow: active === s.id ? `0 4px 14px ${s.color}40` : "none",
              }}
            >
              <span>{s.icon}</span>
              {s.label}
            </button>
          ))}
        </div>

        {/* Content panel */}
        <div
          key={animKey}
          className="rounded-3xl border border-neutral-100 bg-white p-6 shadow-sm md:p-10"
          style={{ animation: "fadeSlide 0.3s ease" }}
        >
          <div className="mb-6 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold" style={{ background: activeSection.color + "15", color: activeSection.color }}>
            <span>{activeSection.icon}</span> {activeSection.label}
          </div>
          {active === "menu" && <MenuSection />}
          {active === "pedidos" && <PedidosSection />}
          {active === "tipos" && <TiposSection />}
          {active === "fidelizacion" && <FidelizacionSection />}
          {active === "cocina" && <CocinaSection />}
        </div>
      </section>

      {/* Pricing */}
      <section className="mx-auto max-w-2xl px-5 pb-16 text-center">
        <h2 className="text-2xl font-black text-neutral-900">Un plan. Todo incluido.</h2>
        <p className="mt-1 text-neutral-500 text-sm">Sin niveles confusos ni funciones escondidas.</p>
        <div className="mt-6 rounded-3xl border-2 bg-white text-left" style={{ borderColor: "#E8552A" }}>
          {/* Header */}
          <div className="rounded-t-3xl px-8 py-6 text-center" style={{ background: "#E8552A" }}>
            <div className="inline-block rounded-full bg-white/20 px-3 py-1 text-xs font-bold text-white mb-2">MenuDigital Pro</div>
            <div className="flex items-end justify-center gap-4">
              <div>
                <p className="text-xs text-white/70 mb-0.5">Mensual</p>
                <p className="text-4xl font-black text-white">$350<span className="text-base font-normal text-white/70">/mes</span></p>
              </div>
              <div className="text-white/40 text-2xl font-light">|</div>
              <div>
                <p className="text-xs text-white/70 mb-0.5">Anual</p>
                <p className="text-4xl font-black text-white">$2,500<span className="text-base font-normal text-white/70">/año</span></p>
                <p className="text-xs text-yellow-200 font-semibold">Ahorra $1,700 🎉</p>
              </div>
            </div>
          </div>
          {/* Features */}
          <div className="px-8 py-6">
            <p className="text-sm font-semibold text-neutral-500 mb-4">¿Qué incluye?</p>
            <div className="space-y-3">
              {[
                ["📲", "Pedidos en la app o por WhatsApp, sin comisiones"],
                ["🎨", "Menú personalizado con tu logo, colores y platillos"],
                ["🖨️", "Impresión de tickets de ventas"],
                ["📺", "Pantalla de comandas para cocina"],
                ["💰", "Cortes de caja claros y al día"],
                ["🔳", "Códigos QR para mesas, volantes y redes"],
                ["🏷️", "Promociones y cupones"],
                ["⭐", "Tarjeta de sellos para fidelizar clientes"],
                ["👥", "Control de clientes (CRM): quién compra, cuánto y cada cuándo"],
                ["✨", "¡Y mucho más!"],
              ].map(([icon, text]) => (
                <div key={text} className="flex items-start gap-3">
                  <span className="text-lg shrink-0">{icon}</span>
                  <span className="text-sm text-neutral-700">{text}</span>
                </div>
              ))}
            </div>
            <div className="mt-5 rounded-2xl p-4" style={{ background: "#fff7f5", border: "1px solid #fde0d8" }}>
              <p className="text-sm text-neutral-700">
                🤝 <strong>Siempre con asesoría y soporte técnico.</strong> Cualquier duda, estamos para ayudarte.
              </p>
            </div>
            <Link href="/registro" className="mt-5 block rounded-full py-3 text-center font-bold text-white" style={{ background: "#E8552A" }}>
              Comenzar 14 días gratis →
            </Link>
            <p className="mt-2 text-xs text-center text-neutral-400">Sin tarjeta requerida · Cancela cuando quieras</p>
          </div>
        </div>
      </section>

      <footer className="border-t py-8 text-center text-xs text-neutral-400">
        MenuDigital · Todo lo que necesitas para digitalizar tu restaurante
      </footer>

      <style>{`
        @keyframes fadeSlide {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </main>
  );
}
