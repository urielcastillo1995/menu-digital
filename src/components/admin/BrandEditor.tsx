"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { CardRadius, CardShadow, CurrencyCode, DayHours, FontKey, MenuLayout, OrderType, Restaurant, WeeklyHours } from "@/lib/types";
import { CURRENCIES } from "@/lib/currency";
import { WEEKDAYS, WEEKDAY_LABELS, DEFAULT_HOURS } from "@/lib/hours";
import MediaUploader from "./MediaUploader";
import CheckoutSuggestionsPicker from "./CheckoutSuggestionsPicker";

const TABS = [
  { id: "negocio",    label: "🏪 Mi negocio" },
  { id: "apariencia", label: "🎨 Apariencia" },
  { id: "pedidos",    label: "🛒 Pedidos" },
  { id: "pagos",      label: "💳 Pagos" },
  { id: "marketing",  label: "📣 Marketing" },
  { id: "horario",    label: "🕐 Horario" },
  { id: "sucursales", label: "🏢 Sucursales" },
  { id: "kiosco",     label: "🖥️ Kiosco" },
] as const;
type TabId = (typeof TABS)[number]["id"];

interface SuggestionItem { id: string; name: string; categoryId: string; suggest: boolean }
interface SuggestionCategory { id: string; name: string }

export default function BrandEditor({ restaurant, suggestionProducts = [], suggestionCategories = [] }: { restaurant: Restaurant; suggestionProducts?: SuggestionItem[]; suggestionCategories?: SuggestionCategory[] }) {
  const router = useRouter();
  const [tab, setTab] = useState<TabId>("negocio");
  const [hours, setHours] = useState<WeeklyHours>(restaurant.brand.hoursWeekly ?? DEFAULT_HOURS);
  const todayISO = (() => { const d = new Date(); const mm = String(d.getMonth()+1).padStart(2,"0"); const dd = String(d.getDate()).padStart(2,"0"); return d.getFullYear()+"-"+mm+"-"+dd; })();
  const [manualClosed, setManualClosed] = useState(restaurant.brand.manualClosedDate === todayISO);
  const [savingClose, setSavingClose] = useState(false);
  const blocked = restaurant.blockedFeatures ?? [];
  const isBlocked = (f: string) => blocked.includes(f as never);
  const ALL_ORDER_TYPES: OrderType[] = ["pickup", "delivery", "dine_in"].filter((t) => {
    if (t === "dine_in" && isBlocked("dine_in")) return false;
    if (t === "pickup" && isBlocked("takeout")) return false;
    if (t === "delivery" && isBlocked("delivery")) return false;
    return true;
  }) as OrderType[];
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
    categoryBarBg: restaurant.brand.categoryBarBg ?? "#111111",
    textColor: restaurant.brand.textColor ?? "",
    floatImages: restaurant.brand.floatImages ?? false,
    showWhatsappFloat: restaurant.brand.showWhatsappFloat ?? true,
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
    facebook: restaurant.socials?.facebook ?? "",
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
    mpToken: "",
    mpPublicKey: restaurant.brand.mpPublicKey ?? "",
    cardProcessor: restaurant.brand.cardProcessor ?? "mercadopago",
    stripePublicKey: restaurant.brand.stripePublicKey ?? "",
    stripeSecret: "",
    kioskEnabled: restaurant.brand.kiosk?.enabled ?? false,
    kioskPayCounter: restaurant.brand.kiosk?.payAtCounter ?? true,
    kioskPayCard: restaurant.brand.kiosk?.payByCard ?? false,
    kioskTerminal: (restaurant.brand.kiosk?.terminalType ?? "clip") as "clip" | "mercadopago_point" | "other",
    kioskTerminalNote: restaurant.brand.kiosk?.terminalNote ?? "",
    kioskMpDeviceId: restaurant.brand.kiosk?.mpPointDeviceId ?? "",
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
          brand: { ...restaurant.brand, hoursWeekly: hours, manualClosedDate: next ? todayISO : null },
        }),
      });
      setManualClosed(next);
      router.refresh();
    } finally { setSavingClose(false); }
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
          socials: { instagram: form.instagram, facebook: form.facebook, whatsapp: form.whatsapp },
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
            transfer: { bank: form.transferBank.trim(), clabe: form.transferClabe.trim(), holder: form.transferHolder.trim() },
            payments: { transfer: form.payTransfer, card: form.payCard },
            cardProcessor: form.cardProcessor as "mercadopago" | "stripe",
            mpPublicKey: form.mpPublicKey.trim() || undefined,
            stripePublicKey: form.stripePublicKey.trim() || undefined,
            promos: promos.filter(Boolean),
            enabledOrderTypes,
            pickupBonus: form.pickupBonus.trim() || undefined,
            kiosk: {
              enabled: form.kioskEnabled,
              payAtCounter: form.kioskPayCounter,
              payByCard: form.kioskPayCard,
              terminalType: form.kioskTerminal,
              terminalNote: form.kioskTerminalNote.trim() || undefined,
              mpPointDeviceId: form.kioskMpDeviceId.trim() || undefined,
            },
            fontFamily: theme.fontFamily,
            bgColor: theme.bgColor,
            cardBg: theme.cardBg,
            cardRadius: theme.cardRadius,
            cardShadow: theme.cardShadow,
            productLayout: theme.productLayout,
            categoryBarBg: theme.categoryBarBg,
            textColor: theme.textColor || undefined,
            floatImages: theme.floatImages,
            showWhatsappFloat: theme.showWhatsappFloat,
          },
        }),
      });
      setSaved(true);
      router.refresh();
    } finally { setSaving(false); }
  }

  return (
    <div className="space-y-0">
      {/* Tab bar */}
      <div className="sticky top-0 z-10 -mx-4 bg-white px-4 shadow-sm sm:-mx-6 sm:px-6">
        <div className="flex overflow-x-auto scrollbar-hide gap-0">
          {TABS.map((t) => {
            const tabLocked =
              (t.id === "marketing" && isBlocked("promotions")) ||
              (t.id === "sucursales" && isBlocked("branches"));
            return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 border-b-2 px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap flex items-center gap-1 ${
                tab === t.id
                  ? "border-[#E8552A] text-[#E8552A]"
                  : "border-transparent text-neutral-500 hover:text-neutral-700"
              }`}
            >
              {t.label}{tabLocked && <span className="text-[11px]">🔒</span>}
            </button>
            );
          })}
        </div>
      </div>

      {/* Tab content */}
      <div className="pt-4 space-y-4">

        {/* ── 🏪 Mi negocio ── */}
        {tab === "negocio" && (
          <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
            <div className="relative h-32 bg-neutral-200" style={{ background: form.primaryColor }}>
              {form.bannerUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={form.bannerUrl} alt="" className="h-full w-full object-cover" />
              )}
            </div>
            <div className="grid gap-3 p-5 sm:grid-cols-2">
              <Text label="Nombre del restaurante" value={form.name} onChange={(v) => set({ name: v })} className="sm:col-span-2" />
              <Text label="Descripción" value={form.description} onChange={(v) => set({ description: v })} className="sm:col-span-2" />
              <div className="sm:col-span-2 grid gap-3 sm:grid-cols-2">
                <MediaUploader label="Banner" accept="image/*" currentUrl={form.bannerUrl} onUploaded={(url) => set({ bannerUrl: url })} />
                <MediaUploader label="Logo" accept="image/*" currentUrl={form.logoUrl} onUploaded={(url) => set({ logoUrl: url })} />
              </div>
              <Text label="Dirección" value={form.address} onChange={(v) => set({ address: v })} className="sm:col-span-2" />
              <Text label="Teléfono" value={form.phone} onChange={(v) => set({ phone: v })} />
              <Text label="Horario visible (ej. Lun–Dom 13–23h)" value={form.hours} onChange={(v) => set({ hours: v })} />
              <Text label="Instagram" value={form.instagram} onChange={(v) => set({ instagram: v })} />
              <Text label="Facebook (usuario o página)" value={form.facebook} onChange={(v) => set({ facebook: v })} />
              <Text label="WhatsApp (con código de país, ej. 521XXXXXXXXXX)" value={form.whatsapp} onChange={(v) => set({ whatsapp: v })} />
              {form.whatsapp && (
                <div className="flex items-center justify-between rounded-xl border border-neutral-200 px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold text-neutral-700">💬 Botón flotante de WhatsApp</p>
                    <p className="text-xs text-neutral-400">Mostrar botón verde en el menú del cliente</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setT({ showWhatsappFloat: !theme.showWhatsappFloat })}
                    className={`relative h-6 w-11 rounded-full transition-colors ${theme.showWhatsappFloat ? "bg-[#25D366]" : "bg-neutral-200"}`}
                  >
                    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${theme.showWhatsappFloat ? "translate-x-5" : "translate-x-0.5"}`} />
                  </button>
                </div>
              )}
              <label className="block text-xs text-neutral-500">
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
            </div>
          </div>
        )}

        {/* ── 🎨 Apariencia ── */}
        {tab === "apariencia" && (
          <div className="rounded-2xl bg-white p-5 shadow-sm space-y-5">
            <div>
              <p className="mb-1 text-sm font-semibold text-neutral-700">Tipografía</p>
              <p className="mb-3 text-xs text-neutral-400">Define la familia de letras de todo el menú.</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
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
            </div>

            <div>
              <p className="mb-3 text-sm font-semibold text-neutral-700">Colores</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {([
                  { label: "Color principal (botones, precios)", colorKey: "primaryColor" as const, isForm: true },
                  { label: "Fondo de página", colorKey: "bgColor" as const, isForm: false },
                  { label: "Fondo de tarjetas", colorKey: "cardBg" as const, isForm: false },
                  { label: "Fondo barra de categorías", colorKey: "categoryBarBg" as const, isForm: false },
                  { label: "Color de texto (auto si vacío)", colorKey: "textColor" as const, isForm: false },
                ]).map(({ label, colorKey, isForm }) => {
                  const val = isForm ? form[colorKey as keyof typeof form] as string : theme[colorKey as keyof typeof theme] as string;
                  const onChange = isForm
                    ? (v: string) => set({ [colorKey]: v } as Parameters<typeof set>[0])
                    : (v: string) => setT({ [colorKey]: v } as Parameters<typeof setT>[0]);
                  return (
                    <label key={colorKey} className="block text-xs text-neutral-500">
                      {label}
                      <div className="mt-1 flex items-center gap-2">
                        <input type="color" value={val} onChange={(e) => onChange(e.target.value)} className="h-9 w-12 rounded border" />
                        <input value={val} onChange={(e) => onChange(e.target.value)} className="w-28 rounded-xl border border-neutral-200 px-2 py-2 text-sm" />
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold text-neutral-700">Bordes de tarjetas</p>
              <div className="flex gap-2">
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
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold text-neutral-700">Sombra en tarjetas</p>
              <div className="flex gap-2">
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
            </div>

            <div>
              {/* Float images toggle */}
              <div className="mb-4 flex items-center justify-between rounded-xl border border-neutral-200 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-neutral-700">🪄 Imágenes flotantes</p>
                  <p className="text-xs text-neutral-400">Las fotos de los productos suben y bajan suavemente</p>
                </div>
                <button
                  type="button"
                  onClick={() => setT({ floatImages: !theme.floatImages })}
                  className={`relative h-6 w-11 rounded-full transition-colors ${theme.floatImages ? "bg-[#E8552A]" : "bg-neutral-200"}`}
                >
                  <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${theme.floatImages ? "translate-x-5" : "translate-x-0.5"}`} />
                </button>
              </div>

              <p className="mb-2 text-sm font-semibold text-neutral-700">Layout de productos</p>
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
          </div>
        )}

        {/* ── 🛒 Pedidos ── */}
        {tab === "pedidos" && (
          <div className="space-y-3">
            {blocked.length > 0 && (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                🚫 Tu plan tiene algunas funciones restringidas por el administrador. Contacta a soporte para más información.
              </div>
            )}
            <div className="rounded-2xl bg-white p-5 shadow-sm">
              <p className="mb-1 text-sm font-semibold text-neutral-700">Tipos de pedido</p>
              <p className="mb-3 text-xs text-neutral-400">Elige qué opciones verá el cliente al ordenar. Debe haber al menos una activa.</p>
              <div className="space-y-2">
                {ALL_ORDER_TYPES.map((t) => (
                  <div key={t}>
                    <PayToggle label={ORDER_TYPE_LABELS[t]} on={enabledOrderTypes.includes(t)} onToggle={() => toggleOrderType(t)} />
                    {/* Sub-settings cuando está activo */}
                    {t === "pickup" && enabledOrderTypes.includes("pickup") && (
                      <div className="mt-1 ml-3 rounded-xl border border-neutral-100 bg-neutral-50 px-4 py-3">
                        <Text
                          label="Incentivo para llevar (opcional)"
                          value={form.pickupBonus}
                          onChange={(v) => set({ pickupBonus: v })}
                          placeholder="Ej: ¡Si pasa por su pedido, le regalamos un refresco!"
                        />
                        <p className="mt-1 text-[11px] text-neutral-400">Se muestra como banner verde en el carrito cuando el cliente elige Para llevar.</p>
                      </div>
                    )}
                    {t === "delivery" && enabledOrderTypes.includes("delivery") && (
                      <div className="mt-1 ml-3 rounded-xl border border-neutral-100 bg-neutral-50 px-4 py-3">
                        <Text
                          label="Costo de envío (0 = gratis)"
                          value={String(form.deliveryFee)}
                          onChange={(v) => set({ deliveryFee: Number(v) || 0 })}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {enabledOrderTypes.length === 1 && (
                <p className="mt-2 text-[11px] text-blue-600">ℹ️ Solo hay un tipo activo. El cliente verá directamente ese formulario con un aviso.</p>
              )}
            </div>

            <div className="rounded-2xl bg-white p-5 shadow-sm">
              <p className="mb-1 text-sm font-semibold text-neutral-700">Propinas sugeridas</p>
              <p className="mb-2 text-xs text-neutral-400">Porcentajes separados por coma. Se muestran como botones al pagar.</p>
              <Text label="" value={form.tipPresets} onChange={(v) => set({ tipPresets: v })} placeholder="Ej: 10, 15, 20" />
            </div>
          </div>
        )}

        {/* ── 💳 Pagos ── */}
        {tab === "pagos" && (
          <div className="rounded-2xl bg-white p-5 shadow-sm space-y-2">
            <p className="mb-1 text-sm font-semibold text-neutral-700">Métodos de pago</p>
            <p className="mb-3 text-xs text-neutral-400">El comensal verá solo los métodos que actives al pedir la cuenta.</p>

            {/* Efectivo — siempre activo */}
            <div className="flex items-center justify-between rounded-xl bg-neutral-50 px-3 py-2.5">
              <span className="text-sm font-medium text-neutral-700">💵 Efectivo</span>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">Siempre activo</span>
            </div>

            {/* Transferencia */}
            <PayToggle label="🏦 Transferencia" on={form.payTransfer} onToggle={() => set({ payTransfer: !form.payTransfer })} />
            {form.payTransfer && (
              <div className="ml-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                <p className="mb-3 text-xs font-semibold text-neutral-600">Datos bancarios</p>
                <p className="mb-3 text-[11px] text-neutral-400">Se muestran al comensal para que copie y pegue en su banca.</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Text label="Banco" value={form.transferBank} onChange={(v) => set({ transferBank: v })} />
                  <Text label="Titular de la cuenta" value={form.transferHolder} onChange={(v) => set({ transferHolder: v })} />
                  <Text label="CLABE / número de cuenta" value={form.transferClabe} onChange={(v) => set({ transferClabe: v })} className="sm:col-span-2" />
                </div>
              </div>
            )}

            {/* Tarjeta */}
            <PayToggle label="💳 Tarjeta en línea" on={form.payCard} onToggle={() => set({ payCard: !form.payCard })} />
            {form.payCard && (
              <div className="ml-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                <p className="mb-2 text-xs font-semibold text-neutral-600">Procesador de pagos</p>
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
                    <p className="mb-2 text-[11px] text-neutral-400">Para probar usa llaves <b>de prueba</b> (<code>pk_test…</code> / <code>sk_test…</code>) y la tarjeta <code>4242 4242 4242 4242</code>.</p>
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
        )}

        {/* ── 📣 Marketing ── */}
        {tab === "marketing" && isBlocked("promotions") && (
          <FeatureLocked name="Marketing y Promociones" description="Crea carruseles de promociones, cupones de descuento y sugerencias de productos al momento de pagar." />
        )}
        {tab === "marketing" && !isBlocked("promotions") && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white p-5 shadow-sm">
              <p className="mb-1 text-sm font-semibold text-neutral-700">Carrusel de promociones</p>
              <p className="mb-4 text-xs text-neutral-400">
                Hasta 3 imágenes que rotan en un carrusel en la parte superior del menú. Deja vacías las que no uses.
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
            <CheckoutSuggestionsPicker products={suggestionProducts} categories={suggestionCategories} />
          </div>
        )}
        {tab === "marketing" && isBlocked("promotions") && null /* FeatureLocked already rendered above */}

        {/* ── 🕐 Horario ── */}
        {tab === "horario" && (
          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="mb-1 text-sm font-semibold text-neutral-700">Horario de atención</p>
            <p className="mb-4 text-xs text-neutral-400">Se muestra como "Abierto/Cerrado ahora" en el menú del cliente. Soporta horarios que cruzan medianoche.</p>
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
                  manualClosed ? "bg-red-600 text-white hover:bg-red-700" : "bg-neutral-200 text-neutral-700 hover:bg-neutral-300"
                }`}
              >
                {savingClose ? "…" : manualClosed ? "Reabrir" : "Cerrar hoy"}
              </button>
            </div>
          </div>
        )}

        {tab === "sucursales" && (
          isBlocked("branches") ? (
            <FeatureLocked name="Sucursales múltiples" description="Administra varias sucursales de tu negocio desde un solo panel, con menú, pedidos y QR independientes para cada una." />
          ) : (
            <BranchesTab currentSlug={restaurant.slug} baseCurrency={restaurant.baseCurrency} />
          )
        )}

        {tab === "kiosco" && (
          <div className="space-y-5">
            <div>
              <p className="mb-1 text-sm font-semibold text-neutral-700">Pantalla de kiosco (autoservicio)</p>
              <p className="text-xs text-neutral-400 mb-3">El cliente pide en la tablet sin necesidad de un mesero. El enlace es: <code className="bg-neutral-100 px-1 rounded text-xs">{`${typeof window !== "undefined" ? window.location.origin : ""}/kiosk/${restaurant.slug}`}</code></p>
              <PayToggle label="Habilitar kiosco" on={form.kioskEnabled} onToggle={() => set({ kioskEnabled: !form.kioskEnabled })} />
            </div>
            {form.kioskEnabled && (
              <>
                <div>
                  <p className="mb-2 text-sm font-semibold text-neutral-700">Opciones de pago en kiosco</p>
                  <div className="space-y-2">
                    <PayToggle label="Pagar en caja (el cliente pasa a la caja a pagar)" on={form.kioskPayCounter} onToggle={() => set({ kioskPayCounter: !form.kioskPayCounter })} />
                    <PayToggle label="Pagar con tarjeta / terminal física" on={form.kioskPayCard} onToggle={() => set({ kioskPayCard: !form.kioskPayCard })} />
                  </div>
                </div>
                {form.kioskPayCard && (
                  <div>
                    <p className="mb-2 text-sm font-semibold text-neutral-700">Terminal física</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-neutral-500 mb-1">Tipo de terminal</label>
                        <select value={form.kioskTerminal} onChange={(e) => set({ kioskTerminal: e.target.value as "clip" | "mercadopago_point" | "other" })}
                          className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8552A]/30">
                          <option value="clip">Clip</option>
                          <option value="mercadopago_point">Mercado Pago Point</option>
                          <option value="other">Otra</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-neutral-500 mb-1">Instrucciones para el cliente al pagar con tarjeta</label>
                        <input type="text" value={form.kioskTerminalNote}
                          onChange={(e) => set({ kioskTerminalNote: e.target.value })}
                          placeholder="Ej: Acércate a la caja y presenta tu tarjeta en la terminal"
                          className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8552A]/30" />
                      </div>
                      {form.kioskTerminal === "mercadopago_point" && (
                        <div className="sm:col-span-2 rounded-xl border border-blue-100 bg-blue-50 p-4 space-y-3">
                          <div>
                            <p className="text-sm font-bold text-blue-800 mb-1">🔗 Integración automática con MP Point</p>
                            <p className="text-xs text-blue-600">El cliente paga directo en la terminal sin ir a caja. Necesitas el <strong>Device ID</strong> de tu terminal desde el panel de Mercado Pago → Punto de venta.</p>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-neutral-500 mb-1">Device ID de la terminal MP Point</label>
                            <input type="text" value={form.kioskMpDeviceId}
                              onChange={(e) => set({ kioskMpDeviceId: e.target.value })}
                              placeholder="PAX_A910__SMARTPOS123456"
                              className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8552A]/30 font-mono" />
                            <p className="mt-1 text-xs text-neutral-400">Si no tienes el Device ID, el cobro seguirá funcionando como "pagar en caja con tarjeta".</p>
                          </div>
                        </div>
                      )}
                      <div className="hidden">{/* spacer */}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Save bar — hidden on sucursales tab */}
        {tab !== "sucursales" && (
          <div className="flex items-center gap-3 pt-2">
            <button onClick={save} disabled={saving} className="rounded-xl bg-[#E8552A] px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
              {saving ? "Guardando…" : "Guardar cambios"}
            </button>
            {saved && <span className="text-sm text-emerald-600">✓ Guardado</span>}
          </div>
        )}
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

function FeatureLocked({ name, description }: { name: string; description: string }) {
  const [waNumber, setWaNumber] = useState("");
  useEffect(() => {
    fetch("/api/platform").then((r) => r.json()).then((d) => setWaNumber(d.settings?.support_whatsapp ?? "")).catch(() => {});
  }, []);
  const waLink = waNumber
    ? `https://wa.me/${waNumber}?text=${encodeURIComponent(`Hola, me interesa activar la función "${name}" en mi plan de Salur. ¿Pueden ayudarme?`)}`
    : "#";
  return (
    <div className="flex flex-col items-center justify-center gap-5 py-14 px-6 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-orange-50 text-5xl">🔒</div>
      <div>
        <p className="text-lg font-black text-neutral-800">{name}</p>
        <p className="mt-1 text-sm text-neutral-500 max-w-xs">{description}</p>
      </div>
      <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-700 max-w-xs">
        Esta función no está incluida en tu plan actual. Contacta con nosotros para activarla.
      </div>
      {waNumber && <a
        href={waLink}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-600 transition"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.127.558 4.117 1.532 5.845L0 24l6.302-1.513A11.943 11.943 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.818a9.818 9.818 0 01-5.034-1.391l-.361-.214-3.741.898.933-3.638-.235-.374A9.818 9.818 0 1112 21.818z"/></svg>
        Solicitar activación por WhatsApp
      </a>}
    </div>
  );
}

function BranchesTab({ currentSlug, baseCurrency }: { currentSlug?: string; baseCurrency: string }) {
  const [branches, setBranches] = useState<{ id: string; name: string; slug: string; active: boolean }[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  // Opciones de copia
  const [deleting, setDeleting] = useState<string | null>(null);
  const [copyFrom, setCopyFrom] = useState<string>("");
  const [copyBrand, setCopyBrand] = useState(true);
  const [copyMenu, setCopyMenu] = useState(true);
  const [copyOrders, setCopyOrders] = useState(false);
  const [copyLoyalty, setCopyLoyalty] = useState(false);
  const [copying, setCopying] = useState(false);
  const [copyDone, setCopyDone] = useState(false);
  const router = useRouter();

  useState(() => {
    fetch("/api/admin/branches").then((r) => r.json()).then((d) => { setBranches(d.branches ?? []); setLoaded(true); }).catch(() => setLoaded(true));
  });

  async function handleCreate() {
    if (!newName || !newSlug) return;
    setCreating(true); setError("");
    const res = await fetch("/api/admin/branches", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: newName, slug: newSlug, baseCurrency }) });
    const data = await res.json();
    if (!res.ok) { setCreating(false); setError(data.error ?? "Error al crear sucursal"); return; }
    const newBranch = data.branch;
    setBranches((prev) => [...prev, newBranch]);

    // Copiar ajustes si se seleccionó una fuente
    if (copyFrom && (copyBrand || copyMenu || copyOrders || copyLoyalty)) {
      setCopying(true);
      await fetch("/api/admin/copy-branch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceId: copyFrom, targetId: newBranch.id, copyBrand, copyMenu, copyOrders, copyLoyalty }),
      });
      setCopying(false);
      setCopyDone(true);
    }

    setCreating(false);
    setShowForm(false); setNewName(""); setNewSlug(""); setCopyFrom(""); setCopyDone(false);
    router.refresh();
  }

  if (!loaded) return <div className="py-8 text-center text-sm text-neutral-400">Cargando sucursales…</div>;

  const otherBranches = branches.filter((b) => b.slug !== currentSlug);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-bold text-neutral-800">Mis sucursales</h3>
        <p className="text-sm text-neutral-500">Cada sucursal tiene su propio menú, pedidos y QR. Todas bajo el mismo plan.</p>
      </div>

      <div className="space-y-3">
        {branches.map((b) => (
          <div key={b.id} className={`flex items-center justify-between rounded-xl border p-4 ${b.slug === currentSlug ? "border-orange-300 bg-orange-50" : "border-neutral-200 bg-white"}`}>
            <div>
              <p className="font-semibold text-neutral-800">{b.name}</p>
              <p className="text-xs text-neutral-400">/r/{b.slug}</p>
            </div>
            <div className="flex items-center gap-2">
              {b.slug === currentSlug && <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-600">ACTUAL</span>}
              <a href={`/r/${b.slug}`} target="_blank" className="rounded-lg border border-neutral-200 px-3 py-1.5 text-xs text-neutral-500 hover:bg-neutral-50">Ver menú ↗</a>
              {b.slug !== currentSlug && (
                <button
                  onClick={async () => {
                    if (!confirm(`¿Eliminar la sucursal "${b.name}"? Esta acción no se puede deshacer.`)) return;
                    setDeleting(b.id);
                    const res = await fetch("/api/admin/branches", {
                      method: "DELETE",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ restaurantId: b.id }),
                    });
                    setDeleting(null);
                    if (res.ok) setBranches((prev) => prev.filter((x) => x.id !== b.id));
                    else { const d = await res.json(); alert(d.error ?? "Error al eliminar"); }
                  }}
                  disabled={deleting === b.id}
                  className="rounded-lg border border-red-200 px-3 py-1.5 text-xs text-red-500 hover:bg-red-50 disabled:opacity-50"
                >
                  {deleting === b.id ? "…" : "Eliminar"}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {!showForm ? (
        <button onClick={() => setShowForm(true)} className="flex items-center gap-2 rounded-xl border border-dashed border-neutral-300 px-4 py-3 text-sm text-neutral-500 hover:border-neutral-400 hover:bg-neutral-50 w-full">
          + Agregar nueva sucursal
        </button>
      ) : (
        <div className="rounded-xl border border-neutral-200 bg-white p-4 space-y-4">
          <p className="font-semibold text-neutral-800">Nueva sucursal</p>

          <div>
            <label className="text-xs font-medium text-neutral-500">Nombre de la sucursal</label>
            <input value={newName} onChange={(e) => { setNewName(e.target.value); if (!newSlug) setNewSlug(e.target.value.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "")); }}
              placeholder="Ej: Juchutan Norte" className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm" />
          </div>

          <div>
            <label className="text-xs font-medium text-neutral-500">Identificador (URL)</label>
            <div className="mt-1 flex items-center gap-1 rounded-xl border border-neutral-200 px-3 py-2 text-sm">
              <span className="text-neutral-400">/r/</span>
              <input value={newSlug} onChange={(e) => setNewSlug(e.target.value.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, ""))}
                placeholder="juchutan-norte" className="flex-1 outline-none" />
            </div>
            <p className="mt-1 text-[11px] text-neutral-400">Solo letras, números y guiones.</p>
          </div>

          {/* Sección de copia */}
          {otherBranches.length > 0 && (
            <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-4 space-y-3">
              <div>
                <label className="text-xs font-medium text-neutral-600">📋 Copiar desde otra sucursal (opcional)</label>
                <select value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)} className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm">
                  <option value="">— Empezar desde cero —</option>
                  {otherBranches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>

              {copyFrom && (
                <div className="space-y-2">
                  <p className="text-[11px] font-medium uppercase tracking-widest text-neutral-400">¿Qué deseas copiar?</p>
                  {[
                    { key: "brand", label: "🎨 Ajustes de marca", hint: "Colores, logo, banner, tipografía, horarios", value: copyBrand, set: setCopyBrand },
                    { key: "menu", label: "🍽️ Carta completa", hint: "Categorías y todos los productos", value: copyMenu, set: setCopyMenu },
                    { key: "orders", label: "🛒 Configuración de pedidos", hint: "Tipos habilitados, propinas, domicilio", value: copyOrders, set: setCopyOrders },
                    { key: "loyalty", label: "⭐ Fidelización", hint: "Configuración de tarjeta de sellos", value: copyLoyalty, set: setCopyLoyalty },
                  ].map((opt) => (
                    <label key={opt.key} className="flex items-start gap-3 cursor-pointer">
                      <input type="checkbox" checked={opt.value} onChange={(e) => opt.set(e.target.checked)} className="mt-0.5 h-4 w-4 rounded accent-orange-500" />
                      <div>
                        <p className="text-sm font-medium text-neutral-700">{opt.label}</p>
                        <p className="text-xs text-neutral-400">{opt.hint}</p>
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          {error && <p className="text-sm text-red-500">{error}</p>}
          {copying && <p className="text-sm text-blue-600">Copiando ajustes… un momento</p>}
          {copyDone && <p className="text-sm text-emerald-600">✓ Ajustes copiados correctamente</p>}

          <div className="flex gap-2 pt-1">
            <button onClick={handleCreate} disabled={creating || copying || !newName || !newSlug}
              className="rounded-xl bg-[#E8552A] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">
              {creating ? "Creando…" : copying ? "Copiando…" : "Crear sucursal"}
            </button>
            <button onClick={() => { setShowForm(false); setError(""); setCopyFrom(""); }} className="rounded-xl border border-neutral-200 px-4 py-2 text-sm text-neutral-500 hover:bg-neutral-50">
              Cancelar
            </button>
          </div>
        </div>
      )}

      <div className="rounded-xl bg-blue-50 p-4 text-sm text-blue-700">
        💡 Al crear una sucursal, configura su menú, horarios y pagos desde su propio panel. El plan cubre todas tus sucursales.
      </div>
    </div>
  );
}
