"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { CardRadius, CardShadow, CurrencyCode, DayHours, FontKey, MenuLayout, OrderType, Restaurant, WeeklyHours } from "@/lib/types";
import { CURRENCIES } from "@/lib/currency";
import { WEEKDAYS, WEEKDAY_LABELS, DEFAULT_HOURS } from "@/lib/hours";
import MediaUploader from "./MediaUploader";

export default function BrandEditor({ restaurant }: { restaurant: Restaurant }) {
  const router = useRouter();
  const [hours, setHours] = useState<WeeklyHours>(restaurant.brand.hoursWeekly ?? DEFAULT_HOURS);
  const todayISO = (() => { const d = new Date(); const mm = String(d.getMonth()+1).padStart(2,"0"); const dd = String(d.getDate()).padStart(2,"0"); return d.getFullYear()+"-"+mm+"-"+dd; })();
  const [manualClosed, setManualClosed] = useState(restaurant.brand.manualClosedDate === todayISO);
  const [savingClose, setSavingClose] = useState(false);
  const ALL_ORDER_TYPES: OrderType[] = ["pickup", "delivery", "dine_in"];
  const ORDER_TYPE_LABELS: Record<OrderType, string> = { pickup: "Para llevar 🥡", delivery: "A domicilio 🛵", dine_in: "Reserva en mesa 🍴", walk_in: "Venta en caja 🛒" };
  const [enabledOrderTypes, setEnabledOrderTypes] = useState<OrderType[]>(restaurant.brand.enabledOrderTypes ?? ["pickup", "delivery", "dine_in"]);
  function toggleOrderType(t: OrderType) {
    setEnabledOrderTypes((prev) => { const next = prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]; return next.length ? next : prev; });
    setSaved(false);
  }
  const [promos, setPromos] = useState<string[]>(() => [...(restaurant.brand.promos ?? []), "", "", ""].slice(0, 3));
  const setPromoAt = (i: number, url: string) => { setPromos((cur) => cur.map((p, idx) => (idx === i ? url : p))); setSaved(false); };
  const [theme, setTheme] = useState({
    fontFamily: (restaurant.brand.fontFamily ?? "inter") as FontKey,
    bgColor: restaurant.brand.bgColor ?? "#faf8f5",
    cardBg: restaurant.brand.cardBg ?? "#ffffff",
    cardRadius: (restaurant.brand.cardRadius ?? "md") as CardRadius,
    cardShadow: (restaurant.brand.cardShadow ?? "sm") as CardShadow,
    productLayout: (restaurant.brand.productLayout ?? "grid") as MenuLayout,
  });
  const setT = (patch: Partial<typeof theme>) => { setTheme((t) => ({ ...t, ...patch })); setSaved(false); };

  const [form, setForm] = useState({
    name: restaurant.name,
    description: restaurant.brand.description?.es ?? "",
    primaryColor: restaurant.brand.primaryColor,
    bannerUrl: restaurant.brand.bannerUrl ?? "",
    logoUrl: restaurant.brand.logoUrl ?? "",
    baseCurrency: restaurant.baseCurrency,
    address: restaurant.address ?? "",
    phone: restaurant.phone ?? "",
    hours: restaurant.hours ?? "",
    instagram: restaurant.socials?.instagram ?? "",
    whatsapp: restaurant.socials?.whatsapp ?? "",
    tipPresets: restaurant.tipPresets.join(", "),
    deliveryFee: restaurant.deliveryFee,
    pickupBonus: restaurant.brand.pickupBonus ?? "",
    taxIncluded: restaurant.taxIncluded,
    transferBank: restaurant.brand.transfer?.bank ?? "",
    transferClabe: restaurant.brand.transfer?.clabe ?? "",
    transferHolder: restaurant.brand.transfer?.holder ?? "",
    payTransfer: restaurant.brand.payments?.transfer ?? true,
    payCard: restaurant.brand.payments?.card ?? false,
    mpToken: "", // never prefilled — server-only secret
    mpPublicKey: restaurant.brand.mpPublicKey ?? "", // public, safe to prefill
    cardProcessor: restaurant.brand.cardProcessor ?? "mercadopago",
    stripePublicKey: restaurant.brand.stripePublicKey ?? "",
    stripeSecret: "", // never prefilled — server-only secret
  });
  const setDay = (day: (typeof WEEKDAYS)[number], patch: Partial<DayHours>) => {
    setHours((h) => ({ ...h, [day]: { ...h[day], ...patch } }));
    setSaved(false);
  };
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const set = (patch: Partial<typeof form>) => { setForm((f) => ({ ...f, ...patch })); setSaved(false); };

  async function toggleManualClose() {
    const next = !manualClosed;
    setSavingClose(true);
    try {
      await fetch("/api/admin/restaurant", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brand: {
            ...restaurant.brand,
            hoursWeekly: hours,
            manualClosedDate: next ? todayISO : null,
          },
        }),
      });
      setManualClosed(next);
      router.refresh();
    } finally {
      setSavingClose(false);
    }
  }

  async function save() {
    setSaving(true);
    try {
      await fetch("/api/admin/restaurant", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          baseCurrency: form.baseCurrency,
          address: form.address,
          phone: form.phone,
          hours: form.hours,
          socials: { instagram: form.instagram, whatsapp: form.whatsapp },
          tipPresets: form.tipPresets.split(",").map((s) => Number(s.trim())).filter((n) => !isNaN(n)),
          deliveryFee: Number(form.deliveryFee),
          taxIncluded: form.taxIncluded,
          ...(form.mpToken.trim() ? { mpAccessToken: form.mpToken.trim() } : {}),
          ...(form.stripeSecret.trim() ? { stripeSecretKey: form.stripeSecret.trim() } : {}),
          brand: {
            ...restaurant.brand,
            primaryColor: form.primaryColor,
            bannerUrl: form.bannerUrl || undefined,
            logoUrl: form.logoUrl || undefined,
            description: { ...restaurant.brand.description, es: form.description },
            hoursWeekly: hours,
            transfer: {
              bank: form.transferBank.trim(),
              clabe: form.transferClabe.trim(),
              holder: form.transferHolder.trim(),
            },
            payments: { transfer: form.payTransfer, card: form.payCard },
            cardProcessor: form.cardProcessor as "mercadopago" | "stripe",
            mpPublicKey: form.mpPublicKey.trim() || undefined,
            stripePublicKey: form.stripePublicKey.trim() || undefined,
            promos: promos.filter(Boolean),
            enabledOrderTypes,
            pickupBonus: form.pickupBonus.trim() || undefined,
            fontFamily: theme.fontFamily,
            bgColor: theme.bgColor,
            cardBg: theme.cardBg,
            cardRadius: theme.cardRadius,
            cardShadow: theme.cardShadow,
            productLayout: theme.productLayout,
          },
        }),
      });
      setSaved(true);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        <div className="relative h-32 bg-neutral-200" style={{ background: form.primaryColor }}>
          {form.bannerUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={form.bannerUrl} alt="" className="h-full w-full object-cover" />
          )}
        </div>
        <div className="grid gap-3 p-5 sm:grid-cols-2">
          <Text label="Nombre" value={form.name} onChange={(v) => set({ name: v })} className="sm:col-span-2" />
          <Text label="Descripción" value={form.description} onChange={(v) => set({ description: v })} className="sm:col-span-2" />
          <div className="sm:col-span-2 grid gap-3 sm:grid-cols-2">
            <MediaUploader label="Banner" accept="image/*" currentUrl={form.bannerUrl} onUploaded={(url) => set({ bannerUrl: url })} />
            <MediaUploader label="Logo" accept="image/*" currentUrl={form.logoUrl} onUploaded={(url) => set({ logoUrl: url })} />
          </div>
          <label className="text-xs text-neutral-500">
            Moneda base
            <select value={form.baseCurrency} onChange={(e) => set({ baseCurrency: e.target.value as CurrencyCode })}
              className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm text-neutral-900">
              {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.label}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 pt-5 text-sm">
            <input type="checkbox" checked={form.taxIncluded} onChange={(e) => set({ taxIncluded: e.target.checked })} />
            IVA incluido en precios
          </label>
          <Text label="Dirección" value={form.address} onChange={(v) => set({ address: v })} className="sm:col-span-2" />
          <Text label="Teléfono" value={form.phone} onChange={(v) => set({ phone: v })} />
          <Text label="Horario (resumen, ej. Lun–Dom 13–23h)" value={form.hours} onChange={(v) => set({ hours: v })} />
          <Text label="Instagram" value={form.instagram} onChange={(v) => set({ instagram: v })} />
          <Text label="WhatsApp" value={form.whatsapp} onChange={(v) => set({ whatsapp: v })} />
          <Text label="Propinas sugeridas (%)" value={form.tipPresets} onChange={(v) => set({ tipPresets: v })} />
          <Text label="Costo de envío (0 = gratis)" value={String(form.deliveryFee)} onChange={(v) => set({ deliveryFee: Number(v) || 0 })} />
          <Text label="Incentivo para llevar (opcional)" value={form.pickupBonus} onChange={(v) => set({ pickupBonus: v })} placeholder="Ej: ¡Te regalamos un refresco al recoger!" />
        </div>
      </div>

      {/* Estilo del menú */}
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="mb-1 text-sm font-bold text-neutral-700">🎨 Estilo del menú</h2>
        <p className="mb-4 text-xs text-neutral-400">Personaliza la apariencia del menú que ve el cliente.</p>

        {/* Tipografía */}
        <p className="mb-2 text-xs font-semibold text-neutral-600">Tipografía</p>
        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {([
            { key: "inter",     label: "Moderna",    sample: "Inter" },
            { key: "playfair",  label: "Elegante",   sample: "Playfair" },
            { key: "oswald",    label: "Impactante", sample: "Oswald" },
            { key: "lato",      label: "Casual",     sample: "Lato" },
            { key: "cormorant", label: "Clásica",    sample: "Cormorant" },
          ] as { key: FontKey; label: string; sample: string }[]).map(({ key, label, sample }) => (
            <button key={key} type="button" onClick={() => setT({ fontFamily: key })}
              className={`rounded-xl border px-3 py-2 text-left transition-colors ${theme.fontFamily === key ? "border-[#E8552A] bg-[#E8552A]/5" : "border-neutral-200 hover:border-neutral-400"}`}>
              <span className="block text-xs text-neutral-500">{label}</span>
              <span className="block text-sm font-semibold text-neutral-800">{sample}</span>
            </button>
          ))}
        </div>

        {/* Colores */}
        <p className="mb-2 text-xs font-semibold text-neutral-600">Colores</p>
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-neutral-500">
            Color principal
            <div className="mt-1 flex items-center gap-2">
              <input type="color" value={form.primaryColor} onChange={(e) => set({ primaryColor: e.target.value })} className="h-9 w-12 rounded border" />
              <input value={form.primaryColor} onChange={(e) => set({ primaryColor: e.target.value })} className="w-28 rounded-xl border border-neutral-200 px-2 py-2 text-sm" />
            </div>
          </label>
          <label className="text-xs text-neutral-500">
            Fondo de página
            <div className="mt-1 flex items-center gap-2">
              <input type="color" value={theme.bgColor} onChange={(e) => setT({ bgColor: e.target.value })} className="h-9 w-12 rounded border" />
              <input value={theme.bgColor} onChange={(e) => setT({ bgColor: e.target.value })} className="w-28 rounded-xl border border-neutral-200 px-2 py-2 text-sm" />
            </div>
          </label>
          <label className="text-xs text-neutral-500">
            Fondo de tarjetas
            <div className="mt-1 flex items-center gap-2">
              <input type="color" value={theme.cardBg} onChange={(e) => setT({ cardBg: e.target.value })} className="h-9 w-12 rounded border" />
              <input value={theme.cardBg} onChange={(e) => setT({ cardBg: e.target.value })} className="w-28 rounded-xl border border-neutral-200 px-2 py-2 text-sm" />
            </div>
          </label>
        </div>

        {/* Bordes de tarjetas */}
        <p className="mb-2 text-xs font-semibold text-neutral-600">Bordes de tarjetas</p>
        <div className="mb-4 flex gap-2">
          {([
            { key: "sm", label: "Cuadrado" },
            { key: "md", label: "Suave" },
            { key: "lg", label: "Redondeado" },
            { key: "xl", label: "Pill" },
          ] as { key: CardRadius; label: string }[]).map(({ key, label }) => (
            <button key={key} type="button" onClick={() => setT({ cardRadius: key })}
              className={`flex-1 rounded-xl border py-2 text-xs font-medium transition-colors ${theme.cardRadius === key ? "border-[#E8552A] bg-[#E8552A]/5 text-neutral-900" : "border-neutral-200 text-neutral-500 hover:border-neutral-400"}`}>
              {label}
            </button>
          ))}
        </div>

        {/* Sombra */}
        <p className="mb-2 text-xs font-semibold text-neutral-600">Sombra</p>
        <div className="mb-4 flex gap-2">
          {([
            { key: "none", label: "Sin sombra" },
            { key: "sm",   label: "Suave" },
            { key: "md",   label: "Marcada" },
          ] as { key: CardShadow; label: string }[]).map(({ key, label }) => (
            <button key={key} type="button" onClick={() => setT({ cardShadow: key })}
              className={`flex-1 rounded-xl border py-2 text-xs font-medium transition-colors ${theme.cardShadow === key ? "border-[#E8552A] bg-[#E8552A]/5 text-neutral-900" : "border-neutral-200 text-neutral-500 hover:border-neutral-400"}`}>
              {label}
            </button>
          ))}
        </div>

        {/* Layout de productos */}
        <p className="mb-2 text-xs font-semibold text-neutral-600">Layout de productos</p>
        <div className="grid grid-cols-3 gap-2">
          {([
            { key: "grid",    label: "Cuadrícula", desc: "Imagen grande arriba" },
            { key: "list",    label: "Lista",      desc: "Imagen pequeña al lado" },
            { key: "minimal", label: "Mínimal",    desc: "Solo texto y precio" },
          ] as { key: MenuLayout; label: string; desc: string }[]).map(({ key, label, desc }) => (
            <button key={key} type="button" onClick={() => setT({ productLayout: key })}
              className={`rounded-xl border px-2 py-2.5 text-left transition-colors ${theme.productLayout === key ? "border-[#E8552A] bg-[#E8552A]/5" : "border-neutral-200 hover:border-neutral-400"}`}>
              <span className="block text-xs font-semibold text-neutral-800">{label}</span>
              <span className="block text-[11px] text-neutral-400">{desc}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Promociones (carrusel en el menú del comensal) */}
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="mb-1 text-sm font-bold text-neutral-700">📣 Promociones</h2>
        <p className="mb-3 text-xs text-neutral-400">
          Hasta 3 imágenes que rotan en un carrusel arriba del menú (banners de promos). Deja vacías las que no uses.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <MediaUploader
              key={i}
              label={`Promo ${i + 1}`}
              accept="image/*"
              currentUrl={promos[i] || ""}
              onUploaded={(url) => setPromoAt(i, url)}
            />
          ))}
        </div>
      </div>

      {/* Horarios de atención (abierto/cerrado en el menú del comensal) */}
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-sm font-bold text-neutral-700">Horario de atención</h2>
        <div className="space-y-2">
          {WEEKDAYS.map((day) => {
            const d = hours[day];
            return (
              <div key={day} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="w-24 text-neutral-600">{WEEKDAY_LABELS[day].es}</span>
                <label className="flex items-center gap-1 text-xs text-neutral-500">
                  <input type="checkbox" checked={!d.closed} onChange={(e) => setDay(day, { closed: !e.target.checked })} />
                  Abierto
                </label>
                {!d.closed ? (
                  <>
                    <input type="time" value={d.open} onChange={(e) => setDay(day, { open: e.target.value })}
                      className="rounded-lg border border-neutral-200 px-2 py-1 text-sm" />
                    <span className="text-neutral-400">a</span>
                    <input type="time" value={d.close} onChange={(e) => setDay(day, { close: e.target.value })}
                      className="rounded-lg border border-neutral-200 px-2 py-1 text-sm" />
                  </>
                ) : (
                  <span className="text-xs text-neutral-400">Cerrado</span>
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-neutral-400">Se muestra como "Abierto/Cerrado ahora" en el menú del comensal. Soporta horarios que cruzan medianoche.</p>

        {/* One-day manual override */}
        <div className={`mt-4 flex items-center justify-between rounded-xl px-4 py-3 ${manualClosed ? "bg-red-50 border border-red-200" : "bg-neutral-50 border border-neutral-200"}`}>
          <div>
            <p className={`text-sm font-semibold ${manualClosed ? "text-red-700" : "text-neutral-700"}`}>
              {manualClosed ? "🔴 Cerrado hoy por incidencia" : "🟢 Abierto según horario normal"}
            </p>
            <p className="text-xs text-neutral-400 mt-0.5">
              {manualClosed
                ? "El menú mostrará cerrado todo el día de hoy. Se restablece automáticamente mañana."
                : "Activa esto si hoy no pueden atender por alguna razón extraordinaria."}
            </p>
          </div>
          <button
            type="button"
            onClick={toggleManualClose}
            disabled={savingClose}
            className={`ml-4 shrink-0 rounded-xl px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50 ${
              manualClosed
                ? "bg-red-600 text-white hover:bg-red-700"
                : "bg-neutral-200 text-neutral-700 hover:bg-neutral-300"
            }`}
          >
            {savingClose ? "…" : manualClosed ? "Reabrir" : "Cerrar hoy"}
          </button>
        </div>
      </div>

      {/* Tipos de pedido disponibles en el menú */}
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="mb-1 text-sm font-bold text-neutral-700">🛒 Tipos de pedido</h2>
        <p className="mb-3 text-xs text-neutral-400">Elige qué opciones verá el cliente al ordenar. Debe haber al menos una activa.</p>
        <div className="space-y-2">
          {ALL_ORDER_TYPES.map((t) => (
            <PayToggle key={t} label={ORDER_TYPE_LABELS[t]} on={enabledOrderTypes.includes(t)} onToggle={() => toggleOrderType(t)} />
          ))}
        </div>
        {enabledOrderTypes.length === 1 && (
          <p className="mt-2 text-[11px] text-blue-600">ℹ️ Solo hay un tipo activo. El cliente verá directamente ese formulario con un aviso.</p>
        )}
      </div>

      {/* Métodos de pago habilitados */}
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="mb-1 text-sm font-bold text-neutral-700">💳 Métodos de pago</h2>
        <p className="mb-3 text-xs text-neutral-400">
          Elige qué métodos aceptas. El comensal verá solo los que actives al pedir la cuenta.
        </p>
        <div className="space-y-2">
          <div className="flex items-center justify-between rounded-xl bg-neutral-50 px-3 py-2.5">
            <span className="text-sm font-medium text-neutral-700">💵 Efectivo</span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">Siempre activo</span>
          </div>
          <PayToggle label="🏦 Transferencia" on={form.payTransfer} onToggle={() => set({ payTransfer: !form.payTransfer })} />
          <PayToggle label="💳 Tarjeta en línea" on={form.payCard} onToggle={() => set({ payCard: !form.payCard })} />
        </div>
        {form.payTransfer && (
          <p className="mt-2 text-[11px] text-neutral-400">
            Con transferencia activa, llena tus datos bancarios abajo para que el comensal los copie.
          </p>
        )}

        {/* Card processor config — shown when card is enabled */}
        {form.payCard && (
          <div className="mt-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3">
            <p className="mb-2 text-[11px] font-semibold text-neutral-500">¿Con qué procesas las tarjetas?</p>
            <div className="mb-3 grid grid-cols-2 gap-2">
              {(["mercadopago", "stripe"] as const).map((p) => (
                <button key={p} type="button" onClick={() => set({ cardProcessor: p })}
                  className={`rounded-xl border px-3 py-2 text-sm font-medium ${form.cardProcessor === p ? "border-[#E8552A] bg-[#E8552A]/5 text-neutral-900" : "border-neutral-200 text-neutral-500"}`}>
                  {p === "mercadopago" ? "Mercado Pago" : "Stripe"}
                </button>
              ))}
            </div>

            {form.cardProcessor === "mercadopago" ? (
              <>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-600">Mercado Pago</span>
                  {restaurant.mpConfigured && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">✓ Configurado</span>}
                </div>
                <label className="mb-1 block text-[11px] font-medium text-neutral-500">Access Token (secreto)</label>
                <input type="password" value={form.mpToken} onChange={(e) => set({ mpToken: e.target.value })}
                  placeholder={restaurant.mpConfigured ? "•••••••• (pega uno nuevo para reemplazar)" : "APP_USR-… o TEST-…"}
                  className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm" autoComplete="off" />
                <label className="mb-1 mt-2 block text-[11px] font-medium text-neutral-500">Public Key (para el formulario en el menú)</label>
                <input type="text" value={form.mpPublicKey} onChange={(e) => set({ mpPublicKey: e.target.value })}
                  placeholder="APP_USR-… (Public Key)" className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm" autoComplete="off" />
                {!restaurant.mpConfigured && !form.mpToken && <p className="mt-1 text-[11px] text-amber-600">Sin Access Token, el cobro con tarjeta no funcionará.</p>}
              </>
            ) : (
              <>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-600">Stripe</span>
                  {restaurant.stripeConfigured && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">✓ Configurado</span>}
                </div>
                <p className="mb-2 text-[11px] text-neutral-400">Pega tus llaves de Stripe. El cliente paga con su tarjeta dentro del menú. Para probar usa las llaves <b>de prueba</b> (<code>pk_test…</code> / <code>sk_test…</code>) y la tarjeta <code>4242 4242 4242 4242</code>.</p>
                <label className="mb-1 block text-[11px] font-medium text-neutral-500">Secret Key (secreto)</label>
                <input type="password" value={form.stripeSecret} onChange={(e) => set({ stripeSecret: e.target.value })}
                  placeholder={restaurant.stripeConfigured ? "•••••••• (pega una nueva para reemplazar)" : "sk_test_… o sk_live_…"}
                  className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm" autoComplete="off" />
                <label className="mb-1 mt-2 block text-[11px] font-medium text-neutral-500">Publishable Key (para el formulario en el menú)</label>
                <input type="text" value={form.stripePublicKey} onChange={(e) => set({ stripePublicKey: e.target.value })}
                  placeholder="pk_test_… o pk_live_…" className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm" autoComplete="off" />
                {!restaurant.stripeConfigured && !form.stripeSecret && <p className="mt-1 text-[11px] text-amber-600">Sin Secret Key, el cobro con tarjeta no funcionará.</p>}
                {!form.stripePublicKey && <p className="mt-1 text-[11px] text-amber-600">Sin Publishable Key, no se puede mostrar el formulario dentro del menú.</p>}
              </>
            )}
          </div>
        )}
      </div>

      {/* Datos para pago por transferencia */}
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="mb-1 text-sm font-bold text-neutral-700">🏦 Datos para transferencia</h2>
        <p className="mb-3 text-xs text-neutral-400">
          Se muestran al comensal cuando elige "Transferencia" al pedir la cuenta, para que copie y pegue en su banca.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Text label="Banco" value={form.transferBank} onChange={(v) => set({ transferBank: v })} />
          <Text label="Titular de la cuenta" value={form.transferHolder} onChange={(v) => set({ transferHolder: v })} />
          <Text label="CLABE / número de cuenta" value={form.transferClabe} onChange={(v) => set({ transferClabe: v })} className="sm:col-span-2" />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button onClick={save} disabled={saving} className="rounded-xl bg-[#E8552A] px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
          {saving ? "Guardando…" : "Guardar cambios"}
        </button>
        {saved && <span className="text-sm text-emerald-600">✓ Guardado</span>}
      </div>
    </div>
  );
}

function PayToggle({ label, on, onToggle }: { label: string; on: boolean; onToggle: () => void }) {
  return (
    <button type="button" onClick={onToggle} className="flex w-full items-center justify-between rounded-xl bg-neutral-50 px-3 py-2.5">
      <span className="text-sm font-medium text-neutral-700">{label}</span>
      <span className={`relative h-6 w-11 rounded-full transition-colors ${on ? "bg-emerald-500" : "bg-neutral-300"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

function Text({ label, value, onChange, className = "", placeholder }: { label: string; value: string; onChange: (v: string) => void; className?: string; placeholder?: string }) {
  return (
    <label className={`block text-xs text-neutral-500 ${className}`}>
      {label}
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm text-neutral-900" />
    </label>
  );
}
