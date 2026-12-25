"use client";

import { useState, useEffect } from "react";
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
// ─── Comparativa section ─────────────────────────────────────────────────────
const COMPARATIVA_ROWS = [
  { feature: "Precio mensual",         fisico: "$300–600 impresión", otras: "$500–1,500/mes", salur: "$350/mes ✦" },
  { feature: "Pedidos desde el celular", fisico: false, otras: true, salur: true },
  { feature: "QR por mesa",            fisico: false, otras: "Algunos", salur: true },
  { feature: "Para llevar / Recoger",  fisico: false, otras: "Algunos", salur: true },
  { feature: "Fidelización (sellos)",  fisico: false, otras: false, salur: true },
  { feature: "Cambios en tiempo real", fisico: false, otras: true, salur: true },
  { feature: "Múltiples sucursales",   fisico: "Manual", otras: "Extra $$$", salur: true },
  { feature: "Estadísticas de ventas", fisico: false, otras: "Algunas", salur: true },
  { feature: "Soporte en español",     fisico: false, otras: "Limitado", salur: true },
  { feature: "Sin comisión por pedido", fisico: true, otras: false, salur: true },
];

function CmpCell({ val }: { val: boolean | string }) {
  if (val === true) return <span className="flex justify-center"><span className="text-emerald-500 text-lg">✓</span></span>;
  if (val === false) return <span className="flex justify-center"><span className="text-neutral-300 text-lg">✕</span></span>;
  return <span className="text-center text-xs text-neutral-500">{val}</span>;
}

function ComparativaSection() {
  return (
    <section className="mx-auto max-w-5xl px-5 pb-16">
      <div className="text-center mb-10">
        <span className="inline-block rounded-full bg-orange-50 px-4 py-1 text-xs font-bold text-orange-600 mb-3">¿Por qué nosotros?</span>
        <h2 className="text-3xl font-black text-neutral-900">Compara antes de decidir</h2>
        <p className="mt-2 text-sm text-neutral-500">Menú Digital vs imprimir un menú físico vs otras plataformas</p>
      </div>
      <div className="overflow-auto rounded-3xl border border-neutral-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b">
              <th className="px-5 py-4 text-left text-xs font-semibold text-neutral-500 w-1/3">Característica</th>
              <th className="px-4 py-4 text-center text-xs font-semibold text-neutral-400">Menú físico</th>
              <th className="px-4 py-4 text-center text-xs font-semibold text-neutral-400">Otras apps</th>
              <th className="px-4 py-4 text-center text-xs font-black" style={{ color: "#E8552A" }}>
                <span className="inline-flex flex-col items-center gap-0.5">
                  <span>Salur</span>
                  <span className="rounded-full px-2 py-0.5 text-[10px] text-white" style={{ background: "#E8552A" }}>Recomendado</span>
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {COMPARATIVA_ROWS.map((row, i) => (
              <tr key={i} className={`border-b last:border-0 ${i % 2 === 0 ? "bg-neutral-50/50" : ""}`}>
                <td className="px-5 py-3 font-medium text-neutral-800">{row.feature}</td>
                <td className="px-4 py-3"><CmpCell val={row.fisico} /></td>
                <td className="px-4 py-3"><CmpCell val={row.otras} /></td>
                <td className="px-4 py-3" style={{ background: "rgba(232,85,42,0.04)" }}>
                  <CmpCell val={row.salur} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-center text-xs text-neutral-400">* Precios estimados al momento de publicación. Pueden variar según proveedor.</p>
    </section>
  );
}

// ─── Demo section ─────────────────────────────────────────────────────────────
const DEMO_SLIDES = [
  { src: "/screenshots/menu-mobile.webp",   device: "phone" as const, label: "Menú digital interactivo",       desc: "Tus clientes ven el menú desde su celular, con fotos y precios actualizados al instante." },
  { src: "/screenshots/complementos.webp",  device: "phone" as const, label: "Complementos y personalización", desc: "El cliente elige tamaño, extras y agrega notas a su pedido fácilmente." },
  { src: "/screenshots/carrito.webp",       device: "phone" as const, label: "Carrito de pedido",              desc: "Resumen claro del pedido antes de confirmar. Sin confusiones ni errores." },
  { src: "/screenshots/pedidos-vivo.webp",  device: "mac"   as const, label: "Pedidos en tiempo real",         desc: "El restaurante ve cada pedido al instante en cocina o en caja." },
  { src: "/screenshots/fidelizacion.webp",  device: "mac"   as const, label: "Tarjeta de fidelización",        desc: "Tus clientes acumulan sellos y regresan solos." },
  { src: "/screenshots/caja-pedidos.webp",  device: "mac"   as const, label: "Panel de caja",                  desc: "Gestiona todos los pedidos activos desde una sola pantalla." },
];

function DemoSection() {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setCurrent((c) => (c + 1) % DEMO_SLIDES.length), 3800);
    return () => clearInterval(id);
  }, []);

  const activeDevice = DEMO_SLIDES[current].device;
  // Last phone/mac src shown
  const phoneSrc = [...DEMO_SLIDES].reverse().find((s, i, a) => {
    const idx = DEMO_SLIDES.length - 1 - i;
    return DEMO_SLIDES[idx].device === "phone" && idx <= current;
  })?.src ?? DEMO_SLIDES[0].src;
  const macSrc = [...DEMO_SLIDES].slice(0, current + 1).reverse().find(s => s.device === "mac")?.src
    ?? DEMO_SLIDES[3].src;

  return (
    <section className="mx-auto max-w-6xl px-5 pb-16">
      <div className="text-center mb-10">
        <span className="inline-block rounded-full bg-orange-50 px-4 py-1 text-xs font-bold text-orange-600 mb-3">Demo en vivo</span>
        <h2 className="text-3xl font-black text-neutral-900">Mira cómo funciona</h2>
        <p className="mt-2 text-sm text-neutral-500">Desde que el cliente escanea el QR hasta que el pedido llega a cocina</p>
      </div>

      <div className="flex flex-col lg:flex-row items-center gap-8">

        {/* ── Mockups ── */}
        <div className="shrink-0 flex items-end gap-4 justify-center">

          {/* Phone */}
          <div className="transition-all duration-500" style={{ opacity: activeDevice === "phone" ? 1 : 0.35, transform: activeDevice === "phone" ? "scale(1)" : "scale(0.93)" }}>
            <div className="relative rounded-[2rem] border-[5px] border-neutral-800 bg-neutral-800 shadow-2xl overflow-hidden" style={{ width: 170, height: 340 }}>
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-14 h-4 bg-neutral-800 rounded-b-xl z-10" />
              <div className="relative w-full h-full overflow-hidden bg-neutral-100">
                {DEMO_SLIDES.filter(s => s.device === "phone").map((s, i) => (
                  <img key={i} src={s.src} alt={s.label}
                    className="absolute inset-0 w-full h-full object-cover transition-opacity duration-700"
                    style={{ opacity: s.src === phoneSrc ? 1 : 0 }} />
                ))}
              </div>
            </div>
            <p className="text-center text-[10px] text-neutral-400 mt-2 font-semibold tracking-wide">CLIENTE</p>
          </div>

          {/* MacBook */}
          <div className="transition-all duration-500" style={{ opacity: activeDevice === "mac" ? 1 : 0.35, transform: activeDevice === "mac" ? "scale(1)" : "scale(0.93)" }}>
            {/* Screen */}
            <div className="relative rounded-t-xl border-[5px] border-b-0 border-neutral-700 bg-neutral-700 shadow-2xl overflow-hidden" style={{ width: 300, height: 190 }}>
              <div className="absolute top-1.5 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-neutral-500 z-10" />
              <div className="relative w-full h-full overflow-hidden bg-white mt-2">
                {DEMO_SLIDES.filter(s => s.device === "mac").map((s, i) => (
                  <img key={i} src={s.src} alt={s.label}
                    className="absolute inset-0 w-full h-full object-cover object-top transition-opacity duration-700"
                    style={{ opacity: s.src === macSrc ? 1 : 0 }} />
                ))}
              </div>
            </div>
            {/* Base */}
            <div className="h-3 rounded-b-sm" style={{ background: "#4b5563", width: 300 }} />
            <div className="mx-auto h-1.5 rounded-b-xl" style={{ background: "#6b7280", width: 240 }} />
            <p className="text-center text-[10px] text-neutral-400 mt-2 font-semibold tracking-wide">RESTAURANTE</p>
          </div>
        </div>

        {/* Steps */}
        <div className="flex-1 space-y-2.5 w-full">
          {DEMO_SLIDES.map((s, i) => (
            <button key={i} onClick={() => setCurrent(i)}
              className={`w-full text-left rounded-2xl px-5 py-3.5 border transition-all ${i === current ? "border-orange-200 bg-orange-50 shadow-sm" : "border-transparent bg-white hover:bg-neutral-50"}`}>
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black text-white"
                  style={{ background: i === current ? "#E8552A" : "#d1d5db" }}>{i + 1}</span>
                <div>
                  <div className="flex items-center gap-2">
                    <p className={`font-black text-sm ${i === current ? "text-neutral-900" : "text-neutral-500"}`}>{s.label}</p>
                    <span className="text-[10px] rounded-full px-2 py-0.5 font-semibold" style={{ background: s.device === "phone" ? "#dbeafe" : "#dcfce7", color: s.device === "phone" ? "#1d4ed8" : "#15803d" }}>
                      {s.device === "phone" ? "📱 Cliente" : "💻 Admin"}
                    </span>
                  </div>
                  {i === current && <p className="text-xs text-neutral-500 mt-0.5 leading-relaxed">{s.desc}</p>}
                </div>
              </div>
            </button>
          ))}
          {/* Dots */}
          <div className="flex gap-1.5 pt-1">
            {DEMO_SLIDES.map((_, i) => (
              <button key={i} onClick={() => setCurrent(i)}
                className="w-2 h-2 rounded-full transition-all"
                style={{ background: i === current ? "#E8552A" : "#d1d5db", transform: i === current ? "scale(1.4)" : "scale(1)" }} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Clientes section ────────────────────────────────────────────────────────
const LOGOS = [
  { src: "/logos/elena-fuentes.webp", alt: "Elena Fuentes Repostera" },
  { src: "/logos/henderson.webp",     alt: "Restaurant Henderson" },
  { src: "/logos/bocelp.webp",        alt: "Bocelp Empanadas" },
  { src: "/logos/burguesitas.webp",   alt: "Burguesitas" },
  { src: "/logos/rimberio.png",       alt: "Rimberio Restaurant" },
  { src: "/logos/entre-amigos.webp",  alt: "Entre Amigos Parrilla" },
  { src: "/logos/la-cocina-paisa.webp", alt: "La Cocina Paisa" },
  { src: "/logos/pizzeria-gourmet.webp", alt: "Pizzería Gourmet" },
  { src: "/logos/del-tano.webp",      alt: "Del Tano" },
  { src: "/logos/el-pulpo.webp",      alt: "El Pulpo Simpático" },
  { src: "/logos/mercado-del-barrio.webp", alt: "Mercado del Barrio" },
  { src: "/logos/aroma-cafe.webp",    alt: "Aroma Café" },
];

function ClientesSection() {
  return (
    <section className="border-y border-neutral-100 bg-white py-12 overflow-hidden">
      <div className="text-center mb-8 px-5">
        <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "#E8552A" }}>Digitaliza tu restaurante</p>
        <h2 className="text-3xl font-black text-neutral-900">+550 restaurantes ya confían<br className="hidden sm:block" /> en <span style={{ color: "#E8552A" }}>Salur</span></h2>
      </div>
      {/* Marquee infinito */}
      <div className="relative flex overflow-hidden">
        <div className="flex animate-marquee gap-6 pr-6 items-center">
          {[...LOGOS, ...LOGOS].map((l, i) => (
            <div key={i} className="shrink-0 w-24 h-24 rounded-2xl overflow-hidden border border-neutral-100 shadow-sm bg-white flex items-center justify-center p-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={l.src} alt={l.alt} className="w-full h-full object-contain" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── Garantía section ────────────────────────────────────────────────────────
const GARANTIA_ITEMS = [
  { icon: "🎁", title: "14 días gratis", desc: "Prueba todo sin pagar nada. Sin tarjeta de crédito requerida." },
  { icon: "🔓", title: "Cancela cuando quieras", desc: "Sin permanencia ni penalización. Cancelas en un clic." },
  { icon: "💳", title: "Sin cargos ocultos", desc: "El precio que ves es el que pagas. Nada más." },
  { icon: "🛟", title: "Soporte incluido", desc: "Asesoría y soporte técnico en español sin costo adicional." },
];

function GarantiaSection() {
  return (
    <section className="mx-auto max-w-5xl px-5 pb-16">
      <div className="rounded-3xl border border-emerald-100 bg-emerald-50 px-8 py-10">
        <div className="text-center mb-8">
          <span className="text-4xl">🛡️</span>
          <h2 className="mt-2 text-2xl font-black text-neutral-900">Nuestra garantía</h2>
          <p className="mt-1 text-sm text-neutral-500">Cero riesgo. Empieza con confianza.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {GARANTIA_ITEMS.map((item) => (
            <div key={item.title} className="flex flex-col items-center rounded-2xl bg-white px-5 py-6 text-center shadow-sm">
              <span className="text-3xl mb-3">{item.icon}</span>
              <h3 className="font-black text-neutral-900 text-sm mb-1">{item.title}</h3>
              <p className="text-xs text-neutral-500 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-center text-xs text-neutral-400">
          Al terminar tu prueba gratuita, solo continúas si tú decides hacerlo. Nunca te cobramos automáticamente sin aviso.
        </p>
      </div>
    </section>
  );
}

// ─── Urgency bar ─────────────────────────────────────────────────────────────
function UrgencyBar() {
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });

  useEffect(() => {
    function calc() {
      const now = new Date();
      // Cuenta hasta el último día del mes a las 23:59:59
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
      const diff = Math.max(0, end.getTime() - now.getTime());
      const days = Math.floor(diff / 86400000);
      const hours = Math.floor((diff % 86400000) / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setTimeLeft({ days, hours, mins, secs });
    }
    calc();
    const id = setInterval(calc, 1000);
    return () => clearInterval(id);
  }, []);

  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <div className="sticky top-0 z-40 w-full" style={{ background: "#E8552A" }}>
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 py-2 text-center text-sm font-semibold text-white">
        <span>🔥 Oferta especial de mes — primeros 14 días gratis</span>
        <span className="flex items-center gap-1.5">
          <span className="rounded bg-white/20 px-1.5 py-0.5 font-mono text-xs">{pad(timeLeft.days)}d</span>
          <span className="rounded bg-white/20 px-1.5 py-0.5 font-mono text-xs">{pad(timeLeft.hours)}h</span>
          <span className="rounded bg-white/20 px-1.5 py-0.5 font-mono text-xs">{pad(timeLeft.mins)}m</span>
          <span className="rounded bg-white/20 px-1.5 py-0.5 font-mono text-xs">{pad(timeLeft.secs)}s</span>
        </span>
        <Link href="/registro" className="rounded-full bg-white px-4 py-1 text-xs font-black" style={{ color: "#E8552A" }}>
          Registrarme ahora →
        </Link>
      </div>
    </div>
  );
}

// ─── Lead capture form ───────────────────────────────────────────────────────
function LeadForm() {
  const [form, setForm] = useState({ name: "", whatsapp: "", restaurant_name: "", city: "" });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [waNumber, setWaNumber] = useState("");

  useEffect(() => {
    fetch("/api/platform").then((r) => r.json()).then((d) => setWaNumber(d.settings?.support_whatsapp ?? "")).catch(() => {});
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name || !form.whatsapp || !form.restaurant_name) return;
    setSending(true);
    await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    }).catch(() => {});
    setSending(false);
    setSent(true);
    // Abrir WhatsApp con los datos
    if (waNumber) {
      const msg = `¡Hola! Me interesa conocer el menú digital para mi restaurante 🍽️\n\n👤 Nombre: ${form.name}\n📱 WhatsApp: ${form.whatsapp}\n🍴 Restaurante: ${form.restaurant_name}${form.city ? `\n📍 Ciudad: ${form.city}` : ""}`;
      window.open(`https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`, "_blank");
    }
  }

  if (sent) {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <div className="text-5xl">🎉</div>
        <p className="font-black text-neutral-800 text-lg">¡Listo! En breve te contactamos</p>
        <p className="text-sm text-neutral-500">Revisa tu WhatsApp, te enviaremos la demo de tu menú personalizado.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="text-xs font-semibold text-neutral-500">Tu nombre *</label>
          <input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Ej. Carlos Martínez" className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm focus:border-orange-300 focus:outline-none" />
        </div>
        <div>
          <label className="text-xs font-semibold text-neutral-500">WhatsApp *</label>
          <input required type="tel" value={form.whatsapp} onChange={(e) => setForm((f) => ({ ...f, whatsapp: e.target.value.replace(/\D/g, "") }))}
            placeholder="521XXXXXXXXXX" className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm focus:border-orange-300 focus:outline-none" />
        </div>
        <div>
          <label className="text-xs font-semibold text-neutral-500">Nombre de tu restaurante *</label>
          <input required value={form.restaurant_name} onChange={(e) => setForm((f) => ({ ...f, restaurant_name: e.target.value }))}
            placeholder="Ej. Tacos El Güero" className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm focus:border-orange-300 focus:outline-none" />
        </div>
        <div>
          <label className="text-xs font-semibold text-neutral-500">Ciudad</label>
          <input value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
            placeholder="Ej. Culiacán" className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm focus:border-orange-300 focus:outline-none" />
        </div>
      </div>
      <button type="submit" disabled={sending} className="w-full rounded-full py-3 font-bold text-white disabled:opacity-60 transition" style={{ background: "#E8552A" }}>
        {sending ? "Enviando…" : "Quiero ver mi demo gratis →"}
      </button>
      <p className="text-center text-xs text-neutral-400">Sin compromiso · Te contactamos en menos de 24 h</p>
    </form>
  );
}

// ─── FAQ accordion ───────────────────────────────────────────────────────────
function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left text-sm font-semibold text-neutral-800 hover:bg-neutral-50 transition"
      >
        <span>{q}</span>
        <span className="shrink-0 text-lg text-neutral-400 transition-transform" style={{ transform: open ? "rotate(45deg)" : "rotate(0deg)" }}>+</span>
      </button>
      {open && (
        <div className="px-5 pb-4 text-sm text-neutral-600 leading-relaxed border-t border-neutral-100 pt-3">
          {a}
        </div>
      )}
    </div>
  );
}

// ─── WhatsApp flotante + pop-up de salida ────────────────────────────────────
function WaFloating() {
  const [waNumber, setWaNumber] = useState("");
  const [exitPopup, setExitPopup] = useState(false);
  const [popupDismissed, setPopupDismissed] = useState(false);

  useEffect(() => {
    fetch("/api/platform").then((r) => r.json()).then((d) => setWaNumber(d.settings?.support_whatsapp ?? "")).catch(() => {});
  }, []);

  // Exit-intent: cuando el mouse sale por arriba
  useEffect(() => {
    if (popupDismissed) return;
    function onMouseLeave(e: MouseEvent) {
      if (e.clientY < 10) setExitPopup(true);
    }
    document.addEventListener("mouseleave", onMouseLeave);
    return () => document.removeEventListener("mouseleave", onMouseLeave);
  }, [popupDismissed]);

  if (!waNumber) return null;

  const waLink = (msg: string) => `https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`;

  return (
    <>
      {/* Botón flotante */}
      <a
        href={waLink("Hola, me interesa saber más sobre el menú digital para mi restaurante 👋")}
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-6 right-5 z-50 flex items-center gap-2 rounded-full bg-emerald-500 px-4 py-3 text-sm font-semibold text-white shadow-lg hover:bg-emerald-600 transition"
        style={{ animation: "popIn 0.4s ease both" }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.136.564 4.133 1.55 5.86L0 24l6.336-1.52A11.942 11.942 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.818a9.818 9.818 0 01-5.004-1.37l-.36-.213-3.76.903.953-3.655-.234-.376A9.818 9.818 0 1112 21.818z"/></svg>
        ¿Tienes dudas?
      </a>

      {/* Pop-up de salida */}
      {exitPopup && !popupDismissed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" onClick={() => { setExitPopup(false); setPopupDismissed(true); }}>
          <div className="relative max-w-sm w-full rounded-3xl bg-white p-8 text-center shadow-2xl" onClick={(e) => e.stopPropagation()} style={{ animation: "popIn 0.3s ease both" }}>
            <button className="absolute top-4 right-4 text-neutral-300 hover:text-neutral-500 text-xl" onClick={() => { setExitPopup(false); setPopupDismissed(true); }}>×</button>
            <div className="text-5xl mb-3">🤔</div>
            <h3 className="text-xl font-black text-neutral-900">¿Te vas sin probar gratis?</h3>
            <p className="mt-2 text-sm text-neutral-500">14 días sin costo y sin tarjeta. Cancela cuando quieras.<br />No tienes nada que perder.</p>
            <Link
              href="/registro"
              className="mt-5 block rounded-full py-3 font-bold text-white"
              style={{ background: "#E8552A" }}
              onClick={() => setPopupDismissed(true)}
            >
              Quiero mis 14 días gratis →
            </Link>
            <a
              href={waLink("Hola, tengo dudas sobre el menú digital antes de registrarme")}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 block text-xs text-neutral-400 hover:text-neutral-600"
            >
              Prefiero hablar con alguien primero →
            </a>
          </div>
        </div>
      )}
    </>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────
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
      <UrgencyBar />
      {/* Nav */}
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <span className="text-lg font-black tracking-tight">🍽️ Salur</span>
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
          Menú interactivo, gestión de pedidos, cocina, fidelización y más — desde <strong>$350/mes</strong> sin contratos.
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
            <div className="inline-block rounded-full bg-white/20 px-3 py-1 text-xs font-bold text-white mb-2">Salur Pro</div>
            <div className="flex items-end justify-center gap-4">
              <div>
                <p className="text-xs text-white/70 mb-0.5">Mensual</p>
                <p className="text-4xl font-black text-white">$350<span className="text-base font-normal text-white/70">/mes</span></p>
              </div>
              <div className="text-white/40 text-2xl font-light">|</div>
              <div>
                <p className="text-xs text-white/70 mb-0.5">Anual</p>
                <p className="text-4xl font-black text-white">$2,950<span className="text-base font-normal text-white/70">/año</span></p>
                <p className="text-xs text-yellow-200 font-semibold">Ahorra $1,250 🎉</p>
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

      {/* ── Demo ── */}
      <DemoSection />

      {/* ── Clientes ── */}
      <ClientesSection />

      {/* ── Formulario de contacto rápido ── */}
      <section className="mx-auto max-w-2xl px-5 pb-16">
        <div className="rounded-3xl border-2 border-orange-100 bg-white px-8 py-10 shadow-sm">
          <div className="text-center mb-6">
            <span className="inline-block rounded-full bg-orange-50 px-4 py-1 text-xs font-bold text-orange-600 mb-3">¿Te interesa?</span>
            <h2 className="text-2xl font-black text-neutral-900">Recibe una demostración gratis</h2>
            <p className="mt-1 text-sm text-neutral-500">Déjanos tus datos y te mostramos cómo quedaría <strong>el menú de tu restaurante</strong>.</p>
          </div>
          <LeadForm />
        </div>
      </section>

      {/* ── Testimonios ── */}
      <section className="mx-auto max-w-5xl px-5 pb-16">
        <div className="text-center mb-10">
          <h2 className="text-2xl font-black text-neutral-900">Lo que dicen los dueños</h2>
          <p className="mt-1 text-sm text-neutral-500">Restaurantes que ya digitalizaron su menú con nosotros</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-3">
          {[
            { name: "Carlos M.", place: "Tacos El Güero · Culiacán", text: "Desde que puse el menú digital mis clientes ya no me preguntan el precio de todo. Piden solos desde el celular y yo solo recibo la comanda en cocina. Cambió todo.", stars: 5, avatar: "👨‍🍳" },
            { name: "Laura V.", place: "Café Miel · Mazatlán", text: "Pensé que iba a ser complicado pero en un día ya lo tenía listo. Mis mesas tienen el QR y los clientes están encantados. El soporte responde rapidísimo.", stars: 5, avatar: "👩‍💼" },
            { name: "Roberto S.", place: "El Rincón Norteño · Los Mochis", text: "Probé otras apps y me cobraban comisión por pedido. Aquí pago fijo al mes y no me descuentan nada. Ya recuperé la inversión en la primera semana.", stars: 5, avatar: "🧑‍🍳" },
          ].map((t) => (
            <div key={t.name} className="rounded-2xl bg-white p-6 shadow-sm border border-neutral-100 flex flex-col gap-3">
              <div className="flex gap-0.5">
                {Array.from({ length: t.stars }).map((_, i) => (
                  <span key={i} className="text-amber-400 text-sm">★</span>
                ))}
              </div>
              <p className="text-sm text-neutral-700 leading-relaxed flex-1">&ldquo;{t.text}&rdquo;</p>
              <div className="flex items-center gap-3 pt-2 border-t border-neutral-50">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-50 text-xl">{t.avatar}</div>
                <div>
                  <p className="text-sm font-bold text-neutral-800">{t.name}</p>
                  <p className="text-xs text-neutral-400">{t.place}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="mx-auto max-w-2xl px-5 pb-16">
        <div className="text-center mb-8">
          <h2 className="text-2xl font-black text-neutral-900">Preguntas frecuentes</h2>
          <p className="mt-1 text-sm text-neutral-500">Todo lo que necesitas saber antes de empezar</p>
        </div>
        <div className="space-y-3">
          {[
            { q: "¿Necesito saber de tecnología o diseño?", a: "Para nada. El sistema está pensado para dueños de restaurante, no para técnicos. En menos de un día tienes tu menú listo con tu logo, colores y platillos. Nosotros te acompañamos." },
            { q: "¿Qué pasa si cancelo?", a: "Puedes cancelar cuando quieras sin penalizaciones. No hay contratos ni letras chicas. Tu menú permanece activo hasta que termine el período pagado." },
            { q: "¿Funciona sin internet en el restaurante?", a: "El cliente necesita internet para ver el menú desde su celular. Dentro del panel de administración también necesitas conexión, pero generalmente los restaurantes ya tienen Wi-Fi." },
            { q: "¿Me cobran comisión por cada pedido?", a: "No. Pagas una sola cuota mensual o anual y todos los pedidos son tuyos. Sin comisiones, sin porcentajes, sin sorpresas." },
            { q: "¿Puedo tener más de un restaurante o sucursal?", a: "Sí, el sistema soporta múltiples sucursales bajo el mismo plan. Cada sucursal tiene su propio menú, pedidos y QR." },
            { q: "¿Hay soporte si tengo algún problema?", a: "Siempre. Contamos con atención por WhatsApp para resolver cualquier duda o situación que se presente. Estamos contigo en todo momento." },
          ].map((item) => (
            <FaqItem key={item.q} q={item.q} a={item.a} />
          ))}
        </div>
      </section>

      {/* ── Comparativa ── */}
      <ComparativaSection />

      {/* ── Garantía ── */}
      <GarantiaSection />

      {/* ── CTA final ── */}
      <section className="mx-auto max-w-2xl px-5 pb-20 text-center">
        <div className="rounded-3xl px-8 py-10" style={{ background: "linear-gradient(135deg, #E8552A 0%, #d04a22 100%)" }}>
          <p className="text-3xl font-black text-white leading-tight">¿Listo para digitalizar<br />tu restaurante hoy?</p>
          <p className="mt-3 text-sm text-white/80">14 días gratis · Sin tarjeta · Cancela cuando quieras</p>
          <Link href="/registro" className="mt-6 inline-block rounded-full bg-white px-8 py-3 font-bold text-[#E8552A] hover:bg-orange-50 transition">
            Comenzar gratis →
          </Link>
        </div>
      </section>

      <footer className="border-t py-8 text-center text-xs text-neutral-400">
        Salur · Todo lo que necesitas para digitalizar tu restaurante
      </footer>

      {/* ── WhatsApp flotante ── */}
      <WaFloating />

      <style>{`
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .animate-marquee {
          animation: marquee 24s linear infinite;
          min-width: max-content;
        }
        @keyframes fadeSlide {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes popIn {
          0% { opacity: 0; transform: scale(0.7); }
          80% { transform: scale(1.05); }
          100% { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </main>
  );
}
