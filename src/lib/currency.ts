import type { CurrencyCode } from "./types";

export const CURRENCIES: { code: CurrencyCode; symbol: string; label: string }[] = [
  { code: "MXN", symbol: "$", label: "Peso MXN" },
  { code: "USD", symbol: "$", label: "US Dollar" },
  { code: "EUR", symbol: "€", label: "Euro" },
  { code: "CAD", symbol: "$", label: "CAD Dollar" },
  { code: "GBP", symbol: "£", label: "Pound" },
  { code: "BRL", symbol: "R$", label: "Real" },
];

// Fallback static rates relative to MXN (used when no live FX key is set).
// 1 unit of base currency = N units of target.
export const FALLBACK_RATES_FROM_MXN: Record<CurrencyCode, number> = {
  MXN: 1,
  USD: 0.058,
  EUR: 0.053,
  CAD: 0.079,
  GBP: 0.046,
  BRL: 0.31,
};

export function convert(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  ratesFromMxn: Record<CurrencyCode, number> = FALLBACK_RATES_FROM_MXN
): number {
  if (from === to) return amount;
  const inMxn = amount / (ratesFromMxn[from] ?? 1);
  return inMxn * (ratesFromMxn[to] ?? 1);
}

export function formatMoney(
  amount: number,
  currency: CurrencyCode,
  locale = "es-MX"
): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: amount % 1 === 0 && currency === "MXN" ? 0 : 2,
    }).format(amount);
  } catch {
    const c = CURRENCIES.find((x) => x.code === currency);
    return `${c?.symbol ?? ""}${amount.toFixed(2)}`;
  }
}
