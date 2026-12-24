"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";

type Section = "menu" | "pedidos" | "tipos" | "fidelizacion" | "cocina";

const SECTIONS: { id: Section; label: string; icon: string; color: string }[] = [
  { id: "menu", label: "Menú Digital", icon: "🍽️", color: "#E8552A" },
  { id: "pedidos", label: "Gestión de Pedidos", icon: "📦", color: "#7C3AED" },
  { id: "tipos", label: "Tipos de Pedido", icon: "🛵", color: "#0891B2" },
  { id: "fidelizacion", label: "Fidelización", icon: "⭐", color: "#D97706" },
  { id: "cocina", label: "Cocina", icon: "👨‍🍳", color: "#059669" },
];

/* ─── Screenshot frame components ─── */

function PhoneScreenshot({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="relative mx-auto w-[260px] rounded-[2rem] border-[6px] border-neutral-800 bg-neutral-800 shadow-2xl shrink-0">
      <div className="absolute left-1/2 top-2 h-2 w-16 -translate-x-1/2 rounded-full bg-neutral-700 z-10" />
      <div className="overflow-hidden rounded-[1.5rem]">
        <Image src={src} alt={alt} width={260} height={500} className="w-full object-cover object-top" style={{ maxHeight: 500 }} />
      </div>
    </div>
  );
}

function BrowserScreenshot({ src, alt, url }: { src: string; alt: string; url: string }) {
  return (
    <div className="mx-auto w-full max-w-lg overflow-hidden rounded-xl border border-neutral-200 shadow-xl shrink-0">
      <div className="flex items-center gap-2 border-b border-neutral-200 bg-neutral-50 px-3 py-2">
        <span className="h-3 w-3 rounded-full bg-red-400" />
        <span className="h-3 w-3 rounded-full bg-yellow-400" />
        <span className="h-3 w-3 rounded-full bg-green-400" />
        <span className="ml-2 flex-1 rounded bg-white px-2 py-0.5 text-xs text-neutral-400 border border-neutral-200">{url}</span>
      </div>
      <Image src={src} alt={alt} width={600} height={420} className="w-full object-cover object-top" style={{ maxHeight: 420 }} />
    </div>
  );
}

/* ─── SECTION: Menú Digital ─── */
function MenuSection() {
  return (
    <div className="flex flex-col gap-8 md:flex-row items-center">
      <div className="flex gap-4 shrink-0">
        <PhoneScreenshot src="/screenshots/menu-mobile.webp" alt="Menú digital móvil" />
        <PhoneScreenshot src="/screenshots/complementos.webp" alt="Complementos de producto" />
      </div>
      <div className="flex-1 space-y-4">
        <h3 className="text-xl font-bold text-neutral-900">Menú mobile-first que enamora</h3>
        {[
          ["🎡", "Carrusel y arco 3D", "Categorías con efecto 3D y zoom al producto central"],
          ["🍕", "Complementos y tamaños", "El cliente personaliza su pedido: tamaños, complementos obligatorios u opcionales"],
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
  return (
    <div className="flex flex-col gap-8 md:flex-row items-center">
      <div className="flex flex-col gap-4 shrink-0 w-full md:w-auto">
        <BrowserScreenshot src="/screenshots/pedidos-vivo.webp" alt="Pedidos en vivo kanban" url="app/admin/pedidos" />
        <BrowserScreenshot src="/screenshots/caja-detalle.webp" alt="Detalle de pedido en caja" url="app/admin/caja" />
      </div>
      <div className="flex-1 space-y-4">
        <h3 className="text-xl font-bold text-neutral-900">Control total de cada pedido</h3>
        {[
          ["📱", "Tiempo real", "Los pedidos llegan instantáneamente al panel sin recargar la página"],
          ["🔔", "Aviso por WhatsApp", "Un clic para avisar al cliente que su pedido está listo o en camino"],
          ["📊", "Kanban visual", "Ve cada pedido en su etapa: Recibido → En preparación → Listo → Entregado"],
          ["🧾", "Impresión de tickets", "Imprime el ticket del cliente directo desde la caja"],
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
    { icon: "🥡", title: "Para llevar", desc: "Cliente ordena desde el menú digital o en mostrador. Recoge cuando esté listo.", tag: "Takeout", color: "#7C3AED" },
    { icon: "🛵", title: "Domicilio", desc: "Pedido con dirección, costo de envío configurable y seguimiento por WhatsApp.", tag: "Delivery", color: "#0891B2" },
    { icon: "🖥️", title: "Punto de venta", desc: "El mesero o cajero toma el pedido desde el panel. Imprime ticket o cobra directamente.", tag: "Caja POS", color: "#059669" },
  ];
  return (
    <div className="space-y-6">
      <div className="text-center">
        <h3 className="text-xl font-bold text-neutral-900">Un solo sistema para todos tus flujos</h3>
        <p className="text-sm text-neutral-500 mt-1">Activa solo los tipos de pedido que uses en tu restaurante</p>
      </div>
      <div className="flex flex-col gap-6 md:flex-row items-start">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 flex-1">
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
        <div className="flex gap-3 shrink-0">
          <PhoneScreenshot src="/screenshots/tracking-listo.webp" alt="Tracking pedido listo para recoger" />
          <PhoneScreenshot src="/screenshots/carrito.webp" alt="Carrito con tipo de pedido" />
        </div>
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
  return (
    <div className="flex flex-col gap-8 md:flex-row items-center">
      <BrowserScreenshot src="/screenshots/fidelizacion.webp" alt="Panel de fidelización con tarjeta de sellos" url="app/admin/loyalty" />
      <div className="flex-1 space-y-4">
        <h3 className="text-xl font-bold text-neutral-900">Clientes que regresan solos</h3>
        {[
          ["⭐", "Tarjeta de sellos digital", "La clásica tarjeta de sellos, ahora automática. Se acumula con cada pedido"],
          ["🎁", "Producto gratis o descuento", "El dueño elige el premio: un producto del menú, descuento fijo o porcentaje"],
          ["📏", "Compra mínima configurable", "Solo ganan sello los pedidos que superan el monto que tú definas"],
          ["👥", "Historial de clientes", "Ve quién compra, cuánto y cada cuándo — tu propio CRM de fidelización"],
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
  return (
    <div className="flex flex-col gap-8 md:flex-row items-center">
      <div className="flex flex-col gap-4 shrink-0 w-full md:w-auto">
        <BrowserScreenshot src="/screenshots/caja-pedidos.webp" alt="Caja con pedidos por confirmar" url="app/admin/caja" />
        <BrowserScreenshot src="/screenshots/caja-camino.webp" alt="Pedido en camino para recoger" url="app/admin/caja" />
      </div>
      <div className="flex-1 space-y-4">
        <h3 className="text-xl font-bold text-neutral-900">Cocina y caja siempre en control</h3>
        {[
          ["📺", "Pantalla de cocina", "Vista limpia solo con los pedidos activos, optimizada para cocina"],
          ["✅", "Avisar al cliente por WhatsApp", "Un clic para avisarle que su pedido está listo o ya va en camino"],
          ["🏃", "Seguimiento en tiempo real", "El cliente ve el estado de su pedido desde su teléfono"],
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
