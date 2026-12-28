"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type {
  Category, CurrencyCode, Product, Restaurant,
} from "@/lib/types";
import { t, ui, LOCALE_LABELS, LOCALE_FLAGS } from "@/lib/i18n";
import { CURRENCIES, FALLBACK_RATES_FROM_MXN } from "@/lib/currency";
import { tagText, type ResolvedMenu } from "@/lib/tags";
import { isOpenNow, inTimeWindow, nextOpeningTime } from "@/lib/hours";
import ProductCard from "./ProductCard";
import Chatbot from "./Chatbot";
import TableBanner from "./TableBanner";
import ActiveOrderBanner from "./ActiveOrderBanner";
import PromoCarousel from "./PromoCarousel";
import { useCart } from "./cart-store";
import { useSettings } from "./useSettings";
import { LOCALES } from "@/lib/types";
import MenuFooter from "./MenuFooter";
import { CarouselH } from "./CarouselH";
import { Carousel3D } from "./Carousel3D";
import BranchSwitcher from "./BranchSwitcher";

interface BranchInfo { id: string; name: string; slug: string; address?: string; }

interface Props {
  restaurant: Restaurant;
  categories: Category[];
  products: Product[];
  table?: string;
  newRound?: boolean;
  menu: ResolvedMenu;
  branches?: BranchInfo[];
  caps: {
    video: boolean;
    maxLanguages: number;
    currencyConverter: boolean;
    chatbot: "none" | "basic" | "advanced";
  };
}

export default function MenuExperience({ restaurant, categories, products, table, newRound, menu, branches = [], caps }: Props) {
  const slug = restaurant.slug;
  const [showNewRound, setShowNewRound] = useState(Boolean(newRound));
  const [showBill, setShowBill] = useState(false);
  const [bill, setBill] = useState<null | { total: number; people: { eater: string; subtotal: number; lines: { name: string; qty: number; unitPrice: number }[] }[]; paidEaters?: { eater: string; method: string }[]; restaurant: { name: string; slug: string; currency: string; transfer?: { bank?: string; clabe?: string; holder?: string } | null; payments?: { transfer?: boolean; card?: boolean } | null } }>(null);
  const [billLoading, setBillLoading] = useState(false);
  const [billPayMethod, setBillPayMethod] = useState<"cash" | "card" | "transfer">("cash");
  const [copied, setCopied] = useState(false);
  const [selectedEater, setSelectedEater] = useState<string | null>(null);
  const [payingEater, setPayingEater] = useState(false);
  const [eaterPaid, setEaterPaid] = useState(false);
  const { settings, update, toggleFavorite, loaded } = useSettings(slug, {
    locale: "es",
    currency: restaurant.baseCurrency,
  });
  const cart = useCart(slug);
  const T = ui(settings.locale);

  const [search, setSearch] = useState("");
  const [activeFilters, setActiveFilters] = useState<string[]>([]);
  const [activeCat, setActiveCat] = useState<string | null>(null);
  const [scrollActiveCat, setScrollActiveCat] = useState<string | null>(null);
  const [showFavs, setShowFavs] = useState(false);
  const [rates, setRates] = useState<Record<CurrencyCode, number>>(FALLBACK_RATES_FROM_MXN);
  const [openNow, setOpenNow] = useState<boolean | null>(null);
  const [nextOpen, setNextOpen] = useState<string | null>(null);
  const [now, setNow] = useState<Date | null>(null); // client time for category schedules
  const bannerRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);

  // Re-evaluate category schedules on the client (avoids SSR/timezone mismatch).
  useEffect(() => {
    setNow(new Date());
    const iv = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const bannerH = bannerRef.current?.offsetHeight ?? 100;
      setScrolled(window.scrollY > bannerH - 20);

      // Auto-highlight category based on scroll position (only when no manual filter)
      const sections = document.querySelectorAll<HTMLElement>("section[data-catid]");
      const offset = 120; // approx sticky bar height
      let current: string | null = null;
      sections.forEach((sec) => {
        if (sec.getBoundingClientRect().top <= offset) {
          current = sec.dataset.catid ?? null;
        }
      });
      setScrollActiveCat(current);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Scroll the active category tab into view when it changes automatically.
  useEffect(() => {
    const bar = document.getElementById("cat-bar");
    if (!bar) return;
    const effectiveCat = activeCat ?? scrollActiveCat;
    if (!effectiveCat) {
      bar.scrollTo({ left: 0, behavior: "smooth" });
      return;
    }
    const btn = bar.querySelector<HTMLElement>(`[data-tabcat="${effectiveCat}"]`);
    if (btn) btn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
  }, [scrollActiveCat, activeCat]);

  // Compute open/closed on the client to avoid hydration mismatch.
  useEffect(() => {
    const update = () => {
      const manualClosedDate = restaurant.brand.manualClosedDate;
      const open = isOpenNow(restaurant.brand.hoursWeekly, new Date(), manualClosedDate);
      setOpenNow(open);
      if (open === false) setNextOpen(nextOpeningTime(restaurant.brand.hoursWeekly, new Date(), settings.locale, manualClosedDate));
      else setNextOpen(null);
    };
    update();
    const iv = setInterval(update, 60000);
    return () => clearInterval(iv);
  }, [restaurant.brand.hoursWeekly, restaurant.brand.manualClosedDate, settings.locale]);

  // Apply brand color + a11y classes + theme
  useEffect(() => {
    const { primaryColor, bgColor, cardBg, cardRadius, cardShadow, fontFamily, categoryBarBg, textColor } = restaurant.brand;
    const root = document.documentElement;
    root.style.setProperty("--brand", primaryColor);
    root.style.setProperty("--menu-bg", bgColor ?? "#faf8f5");
    root.style.setProperty("--card-bg", cardBg ?? "#ffffff");
    root.style.setProperty("--cat-bar-bg", categoryBarBg ?? "#111111");

    // Auto text color: if manual override exists use it, else auto-detect from bg luminance
    const resolvedText = (() => {
      if (textColor) return textColor;
      const hex = (bgColor ?? "#faf8f5").replace("#", "");
      const r = parseInt(hex.slice(0, 2), 16) / 255;
      const g = parseInt(hex.slice(2, 4), 16) / 255;
      const b = parseInt(hex.slice(4, 6), 16) / 255;
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      return lum < 0.4 ? "#ffffff" : "#1a1a1a";
    })();
    const cardText = (() => {
      if (textColor) return textColor;
      const hex = (cardBg ?? "#ffffff").replace("#", "");
      const r = parseInt(hex.slice(0, 2), 16) / 255;
      const g = parseInt(hex.slice(2, 4), 16) / 255;
      const b = parseInt(hex.slice(4, 6), 16) / 255;
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      return lum < 0.4 ? "#ffffff" : "#1a1a1a";
    })();
    root.style.setProperty("--menu-text", resolvedText);
    root.style.setProperty("--card-text", cardText);
    const radiusMap = { sm: "8px", md: "16px", lg: "24px", xl: "9999px" };
    root.style.setProperty("--card-radius", radiusMap[cardRadius ?? "md"]);
    const shadowMap = {
      none: "none",
      sm: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
      md: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
    };
    root.style.setProperty("--card-shadow", shadowMap[cardShadow ?? "sm"]);

    // Load Google Font dynamically
    const fontCssMap: Record<string, string> = {
      playfair: "Playfair+Display:wght@400;600;700",
      oswald: "Oswald:wght@400;500;600",
      lato: "Lato:wght@400;700",
      cormorant: "Cormorant+Garamond:wght@400;600;700",
    };
    const fontFamilyMap: Record<string, string> = {
      inter: "",
      playfair: "'Playfair Display', serif",
      oswald: "'Oswald', sans-serif",
      lato: "'Lato', sans-serif",
      cormorant: "'Cormorant Garamond', serif",
    };
    if (fontFamily && fontFamily !== "inter" && fontCssMap[fontFamily]) {
      let link = document.getElementById("gfont-custom") as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement("link");
        link.id = "gfont-custom";
        link.rel = "stylesheet";
        document.head.appendChild(link);
      }
      link.href = `https://fonts.googleapis.com/css2?family=${fontCssMap[fontFamily]}&display=swap`;
    }
    root.style.setProperty("--menu-font", fontFamilyMap[fontFamily ?? "inter"] || "");

    document.body.classList.toggle("a11y-large", settings.largeText);
    document.body.classList.toggle("a11y-contrast", settings.highContrast);
  }, [restaurant.brand, settings.largeText, settings.highContrast]);

  // Live FX rates (falls back silently)
  useEffect(() => {
    if (!caps.currencyConverter) return;
    fetch(`/api/fx?base=MXN`)
      .then((r) => r.json())
      .then((d) => { if (d?.rates) setRates((prev) => ({ ...prev, ...d.rates })); })
      .catch(() => {});
  }, [caps.currencyConverter]);

  const availableLocales = LOCALES.slice(0, Math.max(1, caps.maxLanguages));

  // Categories whose schedule allows them right now (client time). null time = show all.
  const visibleCatIds = useMemo(
    () => new Set(categories.filter((c) => !now || inTimeWindow(c.schedule, now)).map((c) => c.id)),
    [categories, now]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!visibleCatIds.has(p.categoryId)) return false;
      if (showFavs && !settings.favorites.includes(p.id)) return false;
      if (activeCat && p.categoryId !== activeCat) return false;
      if (activeFilters.length) {
        const ok = activeFilters.every((f) => p.dietTags.includes(f));
        if (!ok) return false;
      }
      if (q) {
        const hay = (
          t(p.name, settings.locale) + " " +
          t(p.description, settings.locale) + " " +
          t(p.ingredients, settings.locale)
        ).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, visibleCatIds, search, activeFilters, activeCat, showFavs, settings.favorites, settings.locale]);

  const grouped = useMemo(() => {
    return categories
      .filter((c) => visibleCatIds.has(c.id))
      .map((c) => ({ cat: c, items: filtered.filter((p) => p.categoryId === c.id) }))
      .filter((g) => g.items.length > 0);
  }, [categories, visibleCatIds, filtered]);

  function toggleFilter(f: string) {
    setActiveFilters((cur) => (cur.includes(f) ? cur.filter((x) => x !== f) : [...cur, f]));
  }

  const nameOf = (id: string) => {
    const p = products.find((x) => x.id === id);
    return p ? t(p.name, settings.locale) : "";
  };

  if (!loaded) {
    return <div className="grid min-h-screen place-items-center text-neutral-400">…</div>;
  }

  const layout = restaurant.brand.productLayout ?? "grid";

  return (
    <div className="mx-auto min-h-screen max-w-md pb-28" style={{ background: "var(--menu-bg)", fontFamily: "var(--menu-font)" }}>
      {/* Utility controls — quitado del top, ahora van encima del banner */}

      {/* Collapsed sticky header — visible after scrolling past banner */}
      {scrolled && (
        <div
          className="fixed left-0 right-0 z-30 mx-auto max-w-md"
          style={{ top: "0px" }}
        >
          <div
            className="flex items-center gap-3 px-4 py-2.5"
            style={{
              background: restaurant.brand.bannerUrl
                ? `linear-gradient(rgba(0,0,0,0.65),rgba(0,0,0,0.65)), url(${restaurant.brand.bannerUrl}) center/cover`
                : "rgba(0,0,0,0.85)",
              backdropFilter: "blur(12px)",
            }}
          >
            {restaurant.brand.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={restaurant.brand.logoUrl}
                alt={restaurant.name}
                className="h-8 w-8 shrink-0 rounded-full object-cover ring-2 ring-white/60"
              />
            )}
            <h1 className="flex-1 truncate text-sm font-bold text-white drop-shadow">{restaurant.name}</h1>
            {openNow !== null && (
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${openNow ? "bg-emerald-500" : "bg-neutral-600"} text-white`}>
                {openNow ? "● Abierto" : "● Cerrado"}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Banner — large hero */}
      <div ref={bannerRef} className="relative w-full overflow-hidden bg-neutral-200" style={{ height: "13rem" }}>
        {restaurant.brand.bannerUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={restaurant.brand.bannerUrl} alt="" className="h-full w-full object-cover" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-black/10" />

        {/* Idioma + moneda — esquina superior derecha del banner */}
        <div className="absolute top-2 right-2 z-10 flex items-center gap-1.5">
          {availableLocales.length > 1 && (
            <select
              value={settings.locale}
              onChange={(e) => update({ locale: e.target.value as typeof settings.locale })}
              className="rounded-lg bg-black/40 backdrop-blur-sm border border-white/20 px-1.5 py-0.5 text-xs text-white"
              aria-label={T.language}
            >
              {availableLocales.map((l) => (
                <option key={l} value={l}>{LOCALE_FLAGS[l]} {LOCALE_LABELS[l]}</option>
              ))}
            </select>
          )}
          {caps.currencyConverter && (
            <select
              value={settings.currency}
              onChange={(e) => update({ currency: e.target.value as CurrencyCode })}
              className="rounded-lg bg-black/40 backdrop-blur-sm border border-white/20 px-1.5 py-0.5 text-xs text-white"
              aria-label={T.currency}
            >
              {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
            </select>
          )}
        </div>

        {/* Centered logo */}
        {restaurant.brand.logoUrl && (
          <div className="absolute inset-0 flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={restaurant.brand.logoUrl}
              alt={restaurant.name}
              className="h-20 w-20 rounded-full object-cover shadow-2xl ring-4 ring-white/80"
            />
          </div>
        )}

        <div className="absolute bottom-3 left-4 right-4 text-white">
          <div className="flex items-end gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold drop-shadow truncate">{restaurant.name}</h1>
                {openNow !== null && (
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${openNow ? "bg-emerald-500" : "bg-neutral-600"} text-white`}>
                    {openNow ? "● Abierto" : "● Cerrado"}
                  </span>
                )}
              </div>
              <p className="text-xs opacity-90 truncate">{t(restaurant.brand.description, settings.locale)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Branch switcher — solo si hay más de una sucursal */}
      {branches.length > 0 && (
        <div className="mx-3 mt-2 flex items-center gap-2 flex-wrap">
          <BranchSwitcher
            currentName={restaurant.name}
            branches={branches}
            isOpen={openNow ?? true}
          />
        </div>
      )}

      {/* Promo carousel */}
      <PromoCarousel images={restaurant.brand.promos ?? []} />

      {/* Closed notice */}
      {openNow === false && (
        <div className="mx-3 mt-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3">
          <p className="text-sm font-bold text-red-700">🔴 El restaurante está cerrado en este momento</p>
          <p className="mt-0.5 text-xs text-red-600">
            {nextOpen
              ? `Puedes explorar el menú, pero los pedidos no están disponibles. ${nextOpen}.`
              : "Puedes explorar el menú, pero los pedidos no están disponibles por ahora."}
          </p>
        </div>
      )}

      {/* Settings bar */}
      <div className={`sticky z-20 ${scrolled ? "top-[40px]" : "top-0"}`}>
        {/* Row 1: mesa label (if any) */}
        {table && (
          <div className="flex items-center justify-between border-b bg-white/95 px-3 py-1 backdrop-blur">
            <span className="rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand">
              🍽️ {T.tableNumber} {table}
            </span>
            <button
              onClick={async () => {
                setShowBill(true);
                setBillLoading(true);
                try {
                  const res = await fetch(`/api/table/bill?slug=${slug}&mesa=${table}`);
                  const data = await res.json();
                  setBill(data.bill ?? null);
                } catch { setBill(null); }
                finally { setBillLoading(false); }
              }}
              className="rounded-full bg-brand px-3 py-0.5 text-xs font-bold text-white active:scale-95"
            >
              💵 Mi cuenta
            </button>
          </div>
        )}

        {/* Row 2: category chips — dark bar */}
        <div id="cat-bar" className="no-scrollbar flex gap-2 overflow-x-auto px-3 py-2.5" style={{ background: "var(--cat-bar-bg, #111)" }}>
          <button
            type="button"
            onClick={() => { setActiveCat(null); setShowFavs(false); }}
            className="whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold tracking-wide transition-colors"
            style={!activeCat && !showFavs && !scrollActiveCat
              ? { background: "var(--brand)", color: "var(--brand-fg)" }
              : { background: "rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.75)" }}
          >
            {T.allFilters.toUpperCase()}
          </button>
          {settings.favorites.length > 0 && (
            <button
              type="button"
              onClick={() => { setShowFavs((v) => !v); setActiveCat(null); }}
              className="whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold tracking-wide transition-colors"
              style={showFavs
                ? { background: "var(--brand)", color: "var(--brand-fg)" }
                : { background: "rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.75)" }}
            >
              ♥ {T.favorites.toUpperCase()} ({settings.favorites.length})
            </button>
          )}
          {categories.filter((c) => visibleCatIds.has(c.id)).map((c) => {
            const isActive = activeCat === c.id || (!activeCat && !showFavs && scrollActiveCat === c.id);
            return (
              <button
                key={c.id}
                data-tabcat={c.id}
                type="button"
                onClick={() => { setActiveCat(c.id === activeCat ? null : c.id); setShowFavs(false); }}
                className="whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold tracking-wide transition-colors"
                style={isActive
                  ? { background: "var(--brand)", color: "var(--brand-fg)" }
                  : { background: "rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.75)" }}
              >
                {t(c.name, settings.locale).toUpperCase()}
              </button>
            );
          })}
        </div>

        {/* diet filters */}
        {menu.sections.diet && (
          <div className="no-scrollbar flex gap-2 overflow-x-auto px-3 pb-2">
            {menu.diet.defs.map((d) => {
              const tt = tagText("diet", d.key, menu.diet, settings.locale);
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => toggleFilter(d.key)}
                  className={`whitespace-nowrap rounded-full border px-2.5 py-1 text-xs ${activeFilters.includes(d.key) ? "border-brand bg-brand/10 text-brand" : "border-neutral-200 text-neutral-500"}`}
                >
                  {tt.emoji} {tt.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* New-round prompt */}
      {table && showNewRound && (
        <div className="px-3 pt-3">
          <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <span className="text-lg">🍽️</span>
            <span className="flex-1 font-semibold">¿Qué más te gustaría agregar?</span>
            <button onClick={() => setShowNewRound(false)} className="text-emerald-600" aria-label="Cerrar">✕</button>
          </div>
        </div>
      )}

      {/* Shared table banner / join */}
      {table && <TableBanner slug={slug} mesa={table} />}

      {/* In-progress order status (visible even after leaving the order screen) */}
      {!table && <ActiveOrderBanner slug={slug} />}

      {/* Currency reference note */}
      {caps.currencyConverter && settings.currency !== restaurant.baseCurrency && (
        <p className="px-4 pt-3 text-center text-[11px] text-neutral-400">
          {T.priceReference} {restaurant.baseCurrency}.
        </p>
      )}

      {/* Menu */}
      <div className="space-y-6 p-3">
        {grouped.length === 0 && (
          <p className="py-16 text-center text-sm text-neutral-400">🙁 {T.search}: 0</p>
        )}
        {grouped.map(({ cat, items }) => {
          const catLayout = cat.layout ?? layout;
          const addProduct = (p: (typeof items)[number], opts?: { upsellId?: string; upsellName?: string; upsellPrice?: number; modifiers?: { groupId: string; groupName: string; optionId: string; optionName: string; price: number }[]; modifierKey?: string; note?: string; qty?: number }) => {
            const baseName = t(p.name, settings.locale);
            const mods = opts?.modifiers ?? [];
            cart.add({
              productId: p.id,
              upsellId: opts?.upsellId,
              name: opts?.upsellName ? `${baseName} · ${opts.upsellName}` : baseName,
              unitPrice: p.price + (opts?.upsellPrice ?? 0) + mods.reduce((s, m) => s + m.price, 0),
              imageUrl: p.imageUrl,
              notes: opts?.note || undefined,
              modifiers: mods.length ? mods : undefined,
              modifierKey: opts?.modifierKey || undefined,
              qty: opts?.qty ?? 1,
            });
          };
          const fmtPrice = (n: number) => {
            const sym = CURRENCIES.find((c) => c.code === settings.currency)?.symbol ?? "$";
            const rate = (rates as Record<string, number>)[settings.currency] ?? 1;
            return `${sym}${(n * rate).toFixed(2)}`;
          };

          return (
          <section key={cat.id} data-catid={cat.id}>
            <h2 className="mb-2 px-1 text-sm font-bold uppercase tracking-wide" style={{ color: "var(--menu-text, #737373)", opacity: 0.7 }}>
              {t(cat.name, settings.locale)}
            </h2>
            {catLayout === "carousel3d" ? (
              <Carousel3D
                products={items}
                onAdd={(p) => addProduct(p)}
                formatPrice={fmtPrice}
                floatImages={restaurant.brand.floatImages}
              />
            ) : catLayout === "carouselH" ? (
              <CarouselH
                products={items}
                onAdd={(p) => addProduct(p)}
                currency={settings.currency}
                formatPrice={fmtPrice}
                T={{ addToCart: T.addToCart }}
                floatImages={restaurant.brand.floatImages}
              />
            ) : (
            <div className={catLayout === "grid" ? "grid grid-cols-1 gap-3" : "flex flex-col gap-2"}>
              {items.map((p, pi) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  locale={settings.locale}
                  currency={settings.currency}
                  baseCurrency={restaurant.baseCurrency}
                  rates={rates}
                  showVideo={caps.video}
                  menu={menu}
                  isFavorite={settings.favorites.includes(p.id)}
                  onToggleFavorite={() => toggleFavorite(p.id)}
                  nameOf={nameOf}
                  cardLayout={catLayout === "list" ? "list" : "grid"}
                  floatImages={restaurant.brand.floatImages}
                  floatIndex={pi}
                  onAdd={({ upsellId, upsellName, upsellPrice, modifiers, modifierKey, note, qty }) => {
                    addProduct(p, { upsellId, upsellName, upsellPrice, modifiers, modifierKey, note, qty });
                  }}
                />
              ))}
            </div>
            )}
          </section>
          );
        })}
      </div>

      {/* Footer */}
      <MenuFooter restaurant={restaurant} locale={settings.locale} />

      {/* Chatbot */}
      <Chatbot
        slug={slug}
        locale={settings.locale}
        enabled={caps.chatbot !== "none"}
        whatsapp={restaurant.brand.showWhatsappFloat !== false && restaurant.socials?.whatsapp ? restaurant.socials.whatsapp : undefined}
      />

      {/* Mi cuenta modal */}
      {showBill && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-t-2xl bg-white p-5 pb-8 shadow-2xl max-h-[85vh] overflow-y-auto space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-neutral-900">Mi cuenta — Mesa {table}</h2>
              <button onClick={() => { setShowBill(false); setBill(null); setBillPayMethod("cash"); setCopied(false); }} className="text-neutral-400 hover:text-neutral-600 text-xl">✕</button>
            </div>

            {billLoading && <p className="text-center text-sm text-neutral-500 py-6">Cargando tu cuenta…</p>}

            {!billLoading && !bill && (
              <p className="text-center text-sm text-neutral-500 py-6">No se encontró cuenta activa para esta mesa.</p>
            )}

            {!billLoading && bill && (() => {
              const fmt = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: bill.restaurant.currency ?? "MXN" }).format(n);
              return (
                <>
                  {/* Desglose por persona */}
                  <div className="space-y-3">
                    {bill.people.map((p) => {
                      const alreadyPaid = bill.paidEaters?.some((e) => e.eater === p.eater);
                      return (
                        <div key={p.eater} className={`rounded-xl border p-3 transition-all ${alreadyPaid ? "border-emerald-200 bg-emerald-50" : "border-neutral-100"}`}>
                          <p className="text-xs font-bold uppercase tracking-wide text-neutral-500 mb-2">{alreadyPaid ? "✅ " : ""}{p.eater}{alreadyPaid ? " — Pagado" : ""}</p>
                          {p.lines.map((l, i) => (
                            <div key={i} className="flex justify-between text-sm py-0.5">
                              <span className="text-neutral-700">{l.qty > 1 ? `${l.qty}× ` : ""}{l.name}</span>
                              <span className="font-semibold">{fmt(l.unitPrice * l.qty)}</span>
                            </div>
                          ))}
                          <div className="flex justify-between text-xs text-neutral-400 border-t mt-1 pt-1">
                            <span>Subtotal</span><span>{fmt(p.subtotal)}</span>
                          </div>
                          {!alreadyPaid && !eaterPaid && bill.people.length > 1 && (
                            <button
                              onClick={() => setSelectedEater(selectedEater === p.eater ? null : p.eater)}
                              className={`mt-2 w-full rounded-xl py-2 text-xs font-bold transition-all border ${selectedEater === p.eater ? "bg-brand border-brand text-white" : "border-brand text-brand bg-white"}`}>
                              {selectedEater === p.eater ? "✓ Seleccionado" : "Esta es mi parte"}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Total */}
                  <div className="flex justify-between rounded-xl bg-neutral-50 px-4 py-3">
                    <span className="font-bold text-neutral-900">Total</span>
                    <span className="text-xl font-bold text-brand">{fmt(bill.total)}</span>
                  </div>

                  {/* Pago individual (si eligió su parte) */}
                  {selectedEater && !eaterPaid && (
                    <div className="rounded-xl border border-brand/30 bg-brand/5 p-3">
                      <p className="text-xs font-bold text-brand mb-2 uppercase tracking-wide">Pagando: {selectedEater}</p>
                      <div className="grid grid-cols-3 gap-2 mb-2">
                        {([{ v: "cash" as const, l: "💵 Efectivo" }, { v: "card" as const, l: "💳 Tarjeta" }, { v: "transfer" as const, l: "📲 Transfer" }]).map((m) => (
                          <button key={m.v} onClick={() => setBillPayMethod(m.v)}
                            className={`rounded-xl border py-2 text-xs font-semibold ${billPayMethod === m.v ? "border-brand bg-brand/10 text-brand" : "border-neutral-200 text-neutral-600"}`}>
                            {m.l}
                          </button>
                        ))}
                      </div>
                      {billPayMethod === "transfer" && bill.restaurant.transfer?.clabe && (
                        <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 mb-2 space-y-1">
                          {bill.restaurant.transfer.bank && <div className="flex justify-between text-xs"><span className="text-blue-600">Banco</span><span className="font-semibold text-blue-900">{bill.restaurant.transfer.bank}</span></div>}
                          {bill.restaurant.transfer.holder && <div className="flex justify-between text-xs"><span className="text-blue-600">Titular</span><span className="font-semibold text-blue-900">{bill.restaurant.transfer.holder}</span></div>}
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-blue-600">CLABE</span>
                            <button onClick={() => { navigator.clipboard?.writeText(bill.restaurant.transfer!.clabe!); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                              className="font-mono font-bold text-blue-900 flex items-center gap-1">{bill.restaurant.transfer.clabe} <span>{copied ? "✅" : "📋"}</span></button>
                          </div>
                        </div>
                      )}
                      {billPayMethod === "cash" && <p className="text-xs text-neutral-500 mb-2">Paga en efectivo con tu mesero.</p>}
                      {billPayMethod === "card" && <p className="text-xs text-neutral-500 mb-2">Solicita la terminal con tu mesero.</p>}
                      <button
                        disabled={payingEater}
                        onClick={async () => {
                          if (billPayMethod === "transfer") {
                            // just mark as paid after confirming transfer
                          }
                          setPayingEater(true);
                          await fetch("/api/table/bill", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ slug, mesa: table, eater: selectedEater, method: billPayMethod }),
                          });
                          setEaterPaid(true);
                          setBill((prev) => prev ? {
                            ...prev,
                            paidEaters: [...(prev.paidEaters ?? []), { eater: selectedEater!, method: billPayMethod, paidAt: new Date().toISOString() }],
                          } : prev);
                          setPayingEater(false);
                        }}
                        className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-white disabled:opacity-60 active:scale-95">
                        {payingEater ? "Registrando…" : `✓ Marcar mi pago${billPayMethod === "transfer" ? " (ya transferí)" : ""}`}
                      </button>
                    </div>
                  )}

                  {eaterPaid && (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-center">
                      <p className="text-sm font-bold text-emerald-700">✅ ¡Tu pago fue registrado!</p>
                      <p className="text-xs text-emerald-600 mt-1">El mesero confirmará y cerrará la mesa cuando todos hayan pagado.</p>
                    </div>
                  )}

                  {/* Método de pago (mesa completa, solo si 1 persona o no eligió parte) */}
                  {/* Pago de mesa completa (si no eligió persona o solo hay 1) */}
                  {(!selectedEater && !eaterPaid) && (
                    <div className="space-y-3">
                      <div className="space-y-2">
                        <p className="text-xs font-bold uppercase tracking-wide text-neutral-500">¿Cómo vas a pagar?</p>
                        <div className="grid grid-cols-3 gap-2">
                          {([ { v: "cash" as const, label: "💵 Efectivo" }, { v: "card" as const, label: "💳 Tarjeta" }, { v: "transfer" as const, label: "📲 Transferencia" } ]).map((m) => (
                            <button key={m.v} onClick={() => setBillPayMethod(m.v)}
                              className={`rounded-xl border py-2 text-xs font-semibold transition-all ${billPayMethod === m.v ? "border-brand bg-brand/10 text-brand" : "border-neutral-200 text-neutral-600"}`}>
                              {m.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      {billPayMethod === "cash" && (
                        <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-4 text-sm text-neutral-600">
                          💵 Paga en efectivo con tu mesero o en caja. ¡Gracias!
                        </div>
                      )}
                      {billPayMethod === "card" && (
                        <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-4 text-sm text-neutral-600">
                          💳 Solicita la terminal con tu mesero para pagar con tarjeta.
                        </div>
                      )}
                      {billPayMethod === "transfer" && (
                        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 space-y-2">
                          <p className="text-xs font-bold uppercase tracking-widest text-blue-700">📲 Datos para transferencia</p>
                          {bill.restaurant.transfer?.bank || bill.restaurant.transfer?.holder || bill.restaurant.transfer?.clabe ? (
                            <>
                              {bill.restaurant.transfer?.bank && (<div className="flex justify-between text-sm"><span className="text-blue-600">Banco</span><span className="font-semibold text-blue-900">{bill.restaurant.transfer.bank}</span></div>)}
                              {bill.restaurant.transfer?.holder && (<div className="flex justify-between text-sm"><span className="text-blue-600">Titular</span><span className="font-semibold text-blue-900">{bill.restaurant.transfer.holder}</span></div>)}
                              {bill.restaurant.transfer?.clabe && (
                                <div className="flex justify-between items-center text-sm">
                                  <span className="text-blue-600">CLABE / Cuenta</span>
                                  <button onClick={() => { navigator.clipboard?.writeText(bill.restaurant.transfer!.clabe!); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                                    className="font-mono font-bold text-blue-900 hover:text-blue-600 active:scale-95 flex items-center gap-1">
                                    {bill.restaurant.transfer.clabe}<span className="text-xs">{copied ? "✅" : "📋"}</span>
                                  </button>
                                </div>
                              )}
                              <p className="text-xs text-blue-500 pt-1">Toca el número para copiarlo</p>
                            </>
                          ) : (
                            <p className="text-sm text-blue-600">El restaurante no tiene datos de transferencia configurados.</p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Sticky cart bar */}
      {cart.count > 0 && (
        <div className="fixed bottom-0 left-1/2 z-30 w-full max-w-md -translate-x-1/2 p-3">
          {openNow === false ? (
            <div className="flex items-center justify-between rounded-2xl bg-neutral-700 px-5 py-3 shadow-lg">
              <span className="text-sm font-semibold text-white">🔴 Restaurante cerrado</span>
              <span className="text-xs text-neutral-300">{nextOpen ?? "Sin horario disponible"}</span>
            </div>
          ) : (
            <Link
              href={`/r/${slug}/cart${table ? `?mesa=${table}` : ""}`}
              className="flex items-center justify-between rounded-2xl bg-brand px-5 py-3 shadow-lg"
              style={{ color: "var(--brand-fg)" }}
            >
              <span className="font-semibold">🛒 {cart.count} · {T.cart}</span>
              <span className="font-bold">{T.yourOrder} →</span>
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
