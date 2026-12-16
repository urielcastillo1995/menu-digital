"use client";

import { useState } from "react";
import type { CurrencyCode, Locale, MenuLayout, Product, UpsellOption } from "@/lib/types";
import { t, ui } from "@/lib/i18n";
import { convert, formatMoney } from "@/lib/currency";
import { tagText, type ResolvedMenu } from "@/lib/tags";

interface Props {
  product: Product;
  locale: Locale;
  currency: CurrencyCode;
  baseCurrency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  showVideo: boolean;
  menu: ResolvedMenu;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onAdd: (upsell?: UpsellOption) => void;
  nameOf: (id: string) => string;
  cardLayout?: MenuLayout;
}

const cardStyle = {
  background: "var(--card-bg)",
  borderRadius: "var(--card-radius)",
  boxShadow: "var(--card-shadow)",
};

export default function ProductCard({
  product, locale, currency, baseCurrency, rates, showVideo, menu,
  isFavorite, onToggleFavorite, onAdd, nameOf, cardLayout = "grid",
}: Props) {
  const [flipped, setFlipped] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [added, setAdded] = useState(false);
  const T = ui(locale);
  const soldOut = !product.available;
  const upsells = product.upsells ?? [];

  function flashAdded() {
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
  }
  function handleAdd() {
    if (upsells.length > 0) setChoosing(true);
    else { onAdd(); flashAdded(); }
  }
  function choose(opt?: UpsellOption) {
    onAdd(opt);
    setChoosing(false);
    flashAdded();
  }

  const basePriceLabel = formatMoney(product.price, baseCurrency);
  const converted =
    currency !== baseCurrency
      ? formatMoney(convert(product.price, baseCurrency, currency, rates), currency)
      : null;

  // ── LIST layout ──────────────────────────────────────────────────────────
  if (cardLayout === "list") {
    return (
      <>
        <div
          className={`flex overflow-hidden border border-black/5 ${soldOut ? "opacity-60" : ""}`}
          style={cardStyle}
        >
          {/* Thumbnail */}
          <div className="relative h-24 w-24 shrink-0 bg-neutral-100">
            {product.videoUrl && showVideo ? (
              <video src={product.videoUrl} className="h-full w-full object-cover" muted loop playsInline autoPlay />
            ) : product.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={product.imageUrl} alt={t(product.name, locale)} className="h-full w-full object-cover" loading="lazy" />
            ) : (
              <div className="flex h-full items-center justify-center text-2xl">🍽️</div>
            )}
            {soldOut && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                <span className="text-[10px] font-bold text-white">{T.soldOut}</span>
              </div>
            )}
          </div>
          {/* Content */}
          <div className="flex flex-1 items-center gap-2 px-3 py-2">
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold leading-tight">{t(product.name, locale)}</h3>
              <p className="mt-0.5 line-clamp-1 text-[11px] text-neutral-500">{t(product.description, locale)}</p>
              <div className="mt-1 font-bold text-brand text-sm">{basePriceLabel}</div>
            </div>
            <button
              type="button"
              disabled={soldOut}
              onClick={handleAdd}
              className={`shrink-0 rounded-xl px-3 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-40 ${added ? "bg-emerald-600" : "bg-brand"}`}
              style={added ? undefined : { color: "var(--brand-fg)" }}
            >
              {added ? "✓" : "+"}
            </button>
          </div>
        </div>
        {choosing && <UpsellSheet product={product} locale={locale} baseCurrency={baseCurrency} upsells={upsells} nameOf={nameOf} onChoose={choose} onClose={() => setChoosing(false)} />}
      </>
    );
  }

  // ── MINIMAL layout ───────────────────────────────────────────────────────
  if (cardLayout === "minimal") {
    return (
      <>
        <div
          className={`flex items-center gap-3 border-b border-neutral-100 px-1 py-3 ${soldOut ? "opacity-60" : ""}`}
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2">
              <h3 className="text-sm font-semibold leading-tight">{t(product.name, locale)}</h3>
              {menu.sections.diet && product.dietTags.slice(0, 2).map((d) => {
                const tt = tagText("diet", d, menu.diet, locale);
                return <span key={d} className="text-xs" title={tt.label}>{tt.emoji}</span>;
              })}
            </div>
            <p className="mt-0.5 line-clamp-1 text-[11px] text-neutral-500">{t(product.description, locale)}</p>
          </div>
          <div className="shrink-0 text-right">
            <div className="font-bold text-brand">{basePriceLabel}</div>
            <button
              type="button"
              disabled={soldOut}
              onClick={handleAdd}
              className={`mt-1 rounded-lg px-3 py-1 text-xs font-semibold text-white transition-colors disabled:opacity-40 ${added ? "bg-emerald-600" : "bg-brand"}`}
              style={added ? undefined : { color: "var(--brand-fg)" }}
            >
              {added ? "✓" : `+ ${T.addToCart}`}
            </button>
          </div>
        </div>
        {choosing && <UpsellSheet product={product} locale={locale} baseCurrency={baseCurrency} upsells={upsells} nameOf={nameOf} onChoose={choose} onClose={() => setChoosing(false)} />}
      </>
    );
  }

  // ── GRID layout (default) ────────────────────────────────────────────────
  return (
    <div className={`flip-card ${flipped ? "flipped" : ""}`}>
      <div className="flip-inner shadow-sm" style={{ minHeight: 280, borderRadius: "var(--card-radius)" }}>
        {/* FRONT */}
        <div
          className={`flip-face overflow-hidden border border-black/5 ${soldOut ? "opacity-60" : ""}`}
          style={cardStyle}
        >
          <div
            role="button"
            tabIndex={0}
            onClick={() => setFlipped(true)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setFlipped(true)}
            className="block w-full cursor-pointer text-left"
            aria-label={t(product.name, locale)}
          >
            <div className="relative aspect-[4/3] bg-neutral-100">
              {product.videoUrl && showVideo ? (
                <video
                  src={product.videoUrl}
                  className="h-full w-full object-cover"
                  muted loop playsInline autoPlay
                />
              ) : product.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={product.imageUrl} alt={t(product.name, locale)} className="h-full w-full object-cover" loading="lazy" />
              ) : (
                <div className="flex h-full items-center justify-center text-4xl">🍽️</div>
              )}

              {/* badges */}
              {menu.sections.badges && (
                <div className="absolute left-2 top-2 flex flex-wrap gap-1">
                  {product.badges.map((b) => {
                    const tt = tagText("badge", b, menu.badges, locale);
                    return (
                      <span key={b} className="rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-semibold shadow">
                        {tt.emoji} {tt.label}
                      </span>
                    );
                  })}
                </div>
              )}

              {soldOut && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="rounded-full bg-black/70 px-3 py-1 text-sm font-semibold text-white">
                    {T.soldOut}
                  </span>
                </div>
              )}

              {/* favorite */}
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onToggleFavorite(); }}
                className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-white/95 shadow"
                aria-label={T.addFavorite}
              >
                <span className={isFavorite ? "text-red-500" : "text-neutral-400"}>
                  {isFavorite ? "♥" : "♡"}
                </span>
              </button>

              {menu.sections.spice && product.spiceLevel > 0 && (
                <span className="absolute bottom-2 left-2 rounded-full bg-white/95 px-2 py-0.5 text-xs shadow">
                  {"🌶️".repeat(product.spiceLevel)}
                </span>
              )}
            </div>
          </div>

          <div className="p-3">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-[15px] font-semibold leading-tight">{t(product.name, locale)}</h3>
              <div className="text-right shrink-0">
                <div className="font-bold text-brand">{basePriceLabel}</div>
                {converted && <div className="text-[11px] text-neutral-500">≈ {converted}</div>}
              </div>
            </div>
            <p className="mt-1 line-clamp-2 text-xs text-neutral-500">{t(product.description, locale)}</p>

            <div className="mt-2 flex flex-wrap items-center gap-1">
              {menu.sections.diet && product.dietTags.slice(0, 3).map((d) => {
                const tt = tagText("diet", d, menu.diet, locale);
                return (
                  <span key={d} className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px]" title={tt.label}>
                    {tt.emoji}
                  </span>
                );
              })}
              {menu.sections.allergens && product.allergens.length > 0 && (
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] text-amber-700" title={T.allergens}>
                  {product.allergens.map((a) => tagText("allergen", a, menu.allergens, locale).emoji).join(" ")}
                </span>
              )}
            </div>

            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setFlipped(true)}
                className="flex-1 rounded-xl border border-neutral-200 px-3 py-2 text-xs font-medium text-neutral-600"
              >
                {T.includes} ↻
              </button>
              <button
                type="button"
                disabled={soldOut}
                onClick={handleAdd}
                className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-40 ${added ? "bg-emerald-600" : "bg-brand"}`}
                style={added ? undefined : { color: "var(--brand-fg)" }}
              >
                {added ? "✓ Agregado" : `+ ${T.addToCart}`}
              </button>
            </div>
          </div>
        </div>

        {/* BACK */}
        <div className="flip-face flip-back border border-black/5 p-4" style={cardStyle}>
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">{t(product.name, locale)}</h3>
            <button type="button" onClick={() => setFlipped(false)} className="text-sm text-neutral-400">✕</button>
          </div>

          <p className="mt-1 text-sm font-medium text-neutral-700">{T.includes}</p>
          <p className="text-sm text-neutral-600">{t(product.ingredients, locale)}</p>

          {menu.sections.allergens && (
            <div className="mt-3">
              <p className="text-xs font-semibold text-neutral-500">{T.allergens}</p>
              {product.allergens.length ? (
                <div className="mt-1 flex flex-wrap gap-1">
                  {product.allergens.map((a) => {
                    const tt = tagText("allergen", a, menu.allergens, locale);
                    return (
                      <span key={a} className="rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-700">
                        {tt.emoji} {tt.label}
                      </span>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-1 text-xs text-neutral-400">—</p>
              )}
            </div>
          )}

          {menu.sections.diet && (
            <div className="mt-3 flex flex-wrap gap-1">
              {product.dietTags.map((d) => {
                const tt = tagText("diet", d, menu.diet, locale);
                return (
                  <span key={d} className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">
                    {tt.emoji} {tt.label}
                  </span>
                );
              })}
            </div>
          )}

          <button
            type="button"
            disabled={soldOut}
            onClick={handleAdd}
            className={`mt-4 w-full rounded-xl px-3 py-2 text-sm font-semibold text-white transition-colors disabled:opacity-40 ${added ? "bg-emerald-600" : "bg-brand"}`}
            style={added ? undefined : { color: "var(--brand-fg)" }}
          >
            {added ? "✓ Agregado" : `+ ${T.addToCart} · ${basePriceLabel}`}
          </button>
        </div>
      </div>

      {/* Upsell chooser */}
      {choosing && <UpsellSheet product={product} locale={locale} baseCurrency={baseCurrency} upsells={upsells} nameOf={nameOf} onChoose={choose} onClose={() => setChoosing(false)} />}
    </div>
  );
}

function UpsellSheet({ product, locale, baseCurrency, upsells, nameOf, onChoose, onClose }: {
  product: Product; locale: Locale; baseCurrency: CurrencyCode;
  upsells: UpsellOption[]; nameOf: (id: string) => string;
  onChoose: (opt?: UpsellOption) => void; onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-4 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-1 flex items-center justify-between">
          <h3 className="text-base font-bold">{t(product.name, locale)}</h3>
          <button type="button" onClick={onClose} className="text-neutral-400">✕</button>
        </div>
        <p className="mb-3 text-sm text-neutral-500">¿Cómo lo quieres?</p>
        <button type="button" onClick={() => onChoose()}
          className="mb-2 flex w-full items-center justify-between rounded-2xl border border-neutral-200 px-4 py-3 text-left hover:border-brand">
          <span className="text-sm font-semibold">Solo así</span>
          <span className="text-sm font-bold">{formatMoney(product.price, baseCurrency)}</span>
        </button>
        {upsells.map((o) => {
          const total = product.price + o.price;
          const included = o.productIds.map(nameOf).filter(Boolean);
          return (
            <button key={o.id} type="button" onClick={() => onChoose(o)}
              className="mb-2 flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-brand/40 bg-brand/5 px-4 py-3 text-left hover:border-brand">
              <span className="min-w-0">
                <span className="block text-sm font-semibold">⭐ {t(o.name, locale)}</span>
                {included.length > 0 && <span className="block truncate text-xs text-neutral-500">Incluye: {included.join(", ")}</span>}
                {o.price > 0 && <span className="block text-xs font-medium text-brand">+ {formatMoney(o.price, baseCurrency)}</span>}
              </span>
              <span className="shrink-0 text-sm font-bold">{formatMoney(total, baseCurrency)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
