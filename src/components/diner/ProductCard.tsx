"use client";

import { useState } from "react";
import type { CurrencyCode, Locale, MenuLayout, ModifierGroup, Product, UpsellOption } from "@/lib/types";
import type { SelectedModifier } from "./cart-store";
import { t, ui } from "@/lib/i18n";
import { convert, formatMoney } from "@/lib/currency";
import { tagText, type ResolvedMenu } from "@/lib/tags";

export interface AddParams {
  upsellId?: string;
  upsellPrice?: number;
  upsellName?: string;
  modifiers: SelectedModifier[];
  modifierKey: string;
  note: string;
  qty: number;
}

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
  onAdd: (params: AddParams) => void;
  nameOf: (id: string) => string;
  cardLayout?: MenuLayout;
  floatImages?: boolean;
  floatIndex?: number;
}

const cardStyle = {
  background: "var(--card-bg)",
  borderRadius: "var(--card-radius)",
  boxShadow: "var(--card-shadow)",
};

export default function ProductCard({
  product, locale, currency, baseCurrency, rates, showVideo, menu,
  isFavorite, onToggleFavorite, onAdd, nameOf, cardLayout = "grid",
  floatImages = false, floatIndex = 0,
}: Props) {
  const floatClass = floatImages ? `img-float img-float-${(floatIndex % 6) + 1}` : "";
  const [flipped, setFlipped] = useState(false);
  const [showSheet, setShowSheet] = useState(false);
  const [added, setAdded] = useState(false);
  const T = ui(locale);
  const soldOut = !product.available;
  const upsells = product.upsells ?? [];
  const modifierGroups = product.modifierGroups ?? [];
  const hasSheet = upsells.length > 0 || modifierGroups.length > 0;

  function flashAdded() {
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
  }

  function handleAdd() {
    if (hasSheet) {
      setShowSheet(true);
    } else {
      onAdd({ modifiers: [], modifierKey: "", note: "", qty: 1 });
      flashAdded();
    }
  }

  function handleSheetAdd(params: AddParams) {
    onAdd(params);
    setShowSheet(false);
    flashAdded();
  }

  const hasRequiredModifiers = modifierGroups.some(
    (g) => g.required && g.min >= 1 && g.options.some((o) => (o.price ?? 0) > 0)
  );
  const basePriceLabel = hasRequiredModifiers
    ? `desde ${formatMoney(product.price, baseCurrency)}`
    : formatMoney(product.price, baseCurrency);
  const converted =
    currency !== baseCurrency
      ? (hasRequiredModifiers ? `desde ` : "") + formatMoney(convert(product.price, baseCurrency, currency, rates), currency)
      : null;

  // ── LIST layout ──────────────────────────────────────────────────────────
  if (cardLayout === "list") {
    return (
      <>
        <div
          className={`flex overflow-hidden border border-black/5 ${soldOut ? "opacity-60" : ""}`}
          style={cardStyle}
        >
          <div className={`relative h-24 w-24 shrink-0 bg-neutral-100 overflow-hidden ${floatClass}`}>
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
          <div className="flex flex-1 items-center gap-2 px-3 py-2">
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold leading-tight" style={{ color: "var(--card-text)" }}>{t(product.name, locale)}</h3>
              <p className="mt-0.5 line-clamp-1 text-[11px]" style={{ color: "var(--card-text, #737373)", opacity: 0.7 }}>{t(product.description, locale)}</p>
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
        {showSheet && (
          <AddSheet
            product={product} locale={locale} baseCurrency={baseCurrency}
            upsells={upsells} modifierGroups={modifierGroups} nameOf={nameOf}
            onAdd={handleSheetAdd} onClose={() => setShowSheet(false)}
          />
        )}
      </>
    );
  }

  // ── MINIMAL layout ───────────────────────────────────────────────────────
  if (cardLayout === "minimal") {
    return (
      <>
        <div className={`flex items-center gap-3 border-b border-neutral-100 px-1 py-3 ${soldOut ? "opacity-60" : ""}`}>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2">
              <h3 className="text-sm font-semibold leading-tight" style={{ color: "var(--card-text)" }}>{t(product.name, locale)}</h3>
              {menu.sections.diet && product.dietTags.slice(0, 2).map((d) => {
                const tt = tagText("diet", d, menu.diet, locale);
                return <span key={d} className="text-xs" title={tt.label}>{tt.emoji}</span>;
              })}
            </div>
            <p className="mt-0.5 line-clamp-1 text-[11px]" style={{ color: "var(--card-text, #737373)", opacity: 0.7 }}>{t(product.description, locale)}</p>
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
        {showSheet && (
          <AddSheet
            product={product} locale={locale} baseCurrency={baseCurrency}
            upsells={upsells} modifierGroups={modifierGroups} nameOf={nameOf}
            onAdd={handleSheetAdd} onClose={() => setShowSheet(false)}
          />
        )}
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
            <div className={`relative aspect-[4/3] bg-neutral-100 overflow-hidden ${floatClass}`}>
              {product.videoUrl && showVideo ? (
                <video src={product.videoUrl} className="h-full w-full object-cover" muted loop playsInline autoPlay />
              ) : product.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={product.imageUrl} alt={t(product.name, locale)} className="h-full w-full object-cover" loading="lazy" />
              ) : (
                <div className="flex h-full items-center justify-center text-4xl">🍽️</div>
              )}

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
                  <span className="rounded-full bg-black/70 px-3 py-1 text-sm font-semibold text-white">{T.soldOut}</span>
                </div>
              )}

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
              <h3 className="text-[15px] font-semibold leading-tight" style={{ color: "var(--card-text)" }}>{t(product.name, locale)}</h3>
              <div className="text-right shrink-0">
                <div className="font-bold text-brand">{basePriceLabel}</div>
                {converted && <div className="text-[11px]" style={{ color: "var(--card-text, #737373)", opacity: 0.6 }}>≈ {converted}</div>}
              </div>
            </div>
            <p className="mt-1 line-clamp-2 text-xs" style={{ color: "var(--card-text, #737373)", opacity: 0.7 }}>{t(product.description, locale)}</p>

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

      {showSheet && (
        <AddSheet
          product={product} locale={locale} baseCurrency={baseCurrency}
          upsells={upsells} modifierGroups={modifierGroups} nameOf={nameOf}
          onAdd={handleSheetAdd} onClose={() => setShowSheet(false)}
        />
      )}
    </div>
  );
}

// ── AddSheet ─────────────────────────────────────────────────────────────────
function AddSheet({ product, locale, baseCurrency, upsells, modifierGroups, nameOf, onAdd, onClose }: {
  product: Product; locale: Locale; baseCurrency: CurrencyCode;
  upsells: UpsellOption[]; modifierGroups: ModifierGroup[];
  nameOf: (id: string) => string;
  onAdd: (params: AddParams) => void; onClose: () => void;
}) {
  const [selectedUpsell, setSelectedUpsell] = useState<UpsellOption | null>(null);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string[]>>({});
  const [note, setNote] = useState("");
  const [qty, setQty] = useState(1);

  const modifierExtra = modifierGroups.flatMap((g) =>
    (selectedOptions[g.id] ?? []).map((oid) => {
      const opt = g.options.find((o) => o.id === oid);
      return opt?.price ?? 0;
    })
  ).reduce((s, v) => s + v, 0);

  const unitPrice = product.price + (selectedUpsell?.price ?? 0) + modifierExtra;
  const total = unitPrice * qty;
  const totalLabel = formatMoney(total, baseCurrency);

  const allRequired = modifierGroups.every((g) => {
    if (!g.required) return true;
    const sel = selectedOptions[g.id] ?? [];
    return sel.length >= g.min;
  });

  function toggleOption(group: ModifierGroup, optId: string) {
    setSelectedOptions((prev) => {
      const cur = prev[group.id] ?? [];
      if (group.max === 1) {
        return { ...prev, [group.id]: [optId] };
      }
      const next = cur.includes(optId) ? cur.filter((x) => x !== optId) : [...cur, optId];
      if (next.length > group.max) next.shift();
      return { ...prev, [group.id]: next };
    });
  }

  function handleConfirm() {
    const modifiers: SelectedModifier[] = modifierGroups.flatMap((g) =>
      (selectedOptions[g.id] ?? []).map((oid) => {
        const opt = g.options.find((o) => o.id === oid)!;
        return {
          groupId: g.id,
          groupName: t(g.name, locale),
          optionId: oid,
          optionName: t(opt.name, locale),
          price: opt.price ?? 0,
        };
      })
    );
    const modifierKey = modifiers.map((m) => m.optionId).sort().join(",");
    onAdd({
      upsellId: selectedUpsell?.id,
      upsellPrice: selectedUpsell?.price,
      upsellName: selectedUpsell ? t(selectedUpsell.name, locale) : undefined,
      modifiers,
      modifierKey,
      note,
      qty,
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose}>
      <div
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-neutral-100 bg-white px-5 py-4">
          <h3 className="text-base font-bold">{t(product.name, locale)}</h3>
          <button type="button" onClick={onClose} className="text-neutral-400 text-lg">✕</button>
        </div>

        <div className="p-5 space-y-5">
          {/* Variants / upsells (size selection) */}
          {upsells.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-semibold text-neutral-700">Tamaño / versión</p>
              <div className="space-y-2">
                <label className={`flex cursor-pointer items-center justify-between rounded-2xl border-2 px-4 py-3 ${!selectedUpsell ? "border-brand bg-brand/5" : "border-neutral-200"}`}>
                  <div className="flex items-center gap-3">
                    <div className={`h-5 w-5 rounded-full border-2 flex items-center justify-center ${!selectedUpsell ? "border-brand" : "border-neutral-300"}`}>
                      {!selectedUpsell && <div className="h-2.5 w-2.5 rounded-full bg-brand" />}
                    </div>
                    <span className="text-sm font-semibold">Precio base</span>
                  </div>
                  <span className="text-sm font-bold text-brand">{formatMoney(product.price, baseCurrency)}</span>
                  <input type="radio" className="sr-only" checked={!selectedUpsell} onChange={() => setSelectedUpsell(null)} />
                </label>
                {upsells.map((u) => {
                  const total = product.price + u.price;
                  const included = u.productIds.map(nameOf).filter(Boolean);
                  const isChecked = selectedUpsell?.id === u.id;
                  return (
                    <label key={u.id} className={`flex cursor-pointer items-center justify-between rounded-2xl border-2 px-4 py-3 ${isChecked ? "border-brand bg-brand/5" : "border-neutral-200"}`}>
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`shrink-0 h-5 w-5 rounded-full border-2 flex items-center justify-center ${isChecked ? "border-brand" : "border-neutral-300"}`}>
                          {isChecked && <div className="h-2.5 w-2.5 rounded-full bg-brand" />}
                        </div>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold">⭐ {t(u.name, locale)}</span>
                          {included.length > 0 && <span className="block text-xs text-neutral-500 truncate">Incluye: {included.join(", ")}</span>}
                        </span>
                      </div>
                      <span className="shrink-0 ml-2 text-sm font-bold text-brand">{formatMoney(total, baseCurrency)}</span>
                      <input type="radio" className="sr-only" checked={isChecked} onChange={() => setSelectedUpsell(u)} />
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Modifier groups */}
          {modifierGroups.length > 0 && (
            <div>
              <div className="mb-3 flex items-center gap-2">
                <span className="text-lg">≡</span>
                <span className="text-sm font-bold text-neutral-700">Complementos</span>
              </div>
              <div className="space-y-5">
                {modifierGroups.map((group) => {
                  const sel = selectedOptions[group.id] ?? [];
                  return (
                    <div key={group.id}>
                      <div className="mb-2 flex items-center gap-2">
                        <span className="text-sm font-semibold text-neutral-800">{t(group.name, locale)}</span>
                        <span className="text-xs text-neutral-500">Elige {group.max === 1 ? "1" : `hasta ${group.max}`}</span>
                        {group.required && (
                          <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-bold text-brand">Obligatorio</span>
                        )}
                      </div>
                      <div className="space-y-2">
                        {group.options.map((opt) => {
                          const isSelected = sel.includes(opt.id);
                          const isRadio = group.max === 1;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => toggleOption(group, opt.id)}
                              className={`w-full flex items-center justify-between rounded-xl border px-4 py-3 text-left transition-colors ${isSelected ? "border-brand bg-brand/5" : "border-neutral-200 hover:border-neutral-300"}`}
                            >
                              <div className="flex items-center gap-3">
                                <div className={`shrink-0 flex items-center justify-center ${isRadio ? "h-5 w-5 rounded-full border-2" : "h-5 w-5 rounded border-2"} ${isSelected ? "border-brand bg-brand" : "border-neutral-300"}`}>
                                  {isSelected && (
                                    isRadio
                                      ? <div className="h-2 w-2 rounded-full bg-white" />
                                      : <svg className="h-3 w-3 text-white" viewBox="0 0 12 12" fill="none"><path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                                  )}
                                </div>
                                <span className="text-sm">{t(opt.name, locale)}</span>
                              </div>
                              {opt.price ? (
                                <span className="text-sm font-semibold text-brand">+{formatMoney(opt.price, baseCurrency)}</span>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Note */}
          <div>
            <p className="mb-1 text-sm font-semibold text-neutral-700">Nota para este producto <span className="font-normal text-neutral-400">(opcional)</span></p>
            <div className="flex items-center gap-2 rounded-xl border border-neutral-200 px-3 py-2">
              <span className="text-neutral-400">✏️</span>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Sin cebolla, extra salsa…"
                className="flex-1 bg-transparent text-sm outline-none placeholder:text-neutral-300"
              />
            </div>
          </div>

          {/* Quantity */}
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-neutral-700">Cantidad</span>
            <div className="flex items-center gap-4">
              <button type="button" onClick={() => setQty(Math.max(1, qty - 1))}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 text-lg text-neutral-600 hover:border-neutral-400">
                −
              </button>
              <span className="w-4 text-center text-sm font-bold">{qty}</span>
              <button type="button" onClick={() => setQty(qty + 1)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-white text-lg hover:opacity-90">
                +
              </button>
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="sticky bottom-0 border-t border-neutral-100 bg-white px-5 py-4">
          <button
            type="button"
            disabled={!allRequired}
            onClick={handleConfirm}
            className="w-full rounded-2xl bg-brand px-5 py-3.5 text-sm font-bold text-white disabled:opacity-40"
            style={{ color: "var(--brand-fg)" }}
          >
            Agregar a mi pedido · {totalLabel} →
          </button>
          {!allRequired && (
            <p className="mt-1.5 text-center text-xs text-neutral-400">Selecciona los complementos obligatorios para continuar</p>
          )}
        </div>
      </div>
    </div>
  );
}
