import { NextResponse } from "next/server";
import { env, flags } from "@/lib/env";
import { FALLBACK_RATES_FROM_MXN, CURRENCIES } from "@/lib/currency";
import type { CurrencyCode } from "@/lib/types";

export const revalidate = 3600; // cache 1h

// Returns { rates: { MXN:1, USD:0.058, ... }, source: "live"|"fallback" }
export async function GET() {
  if (!flags.fx) {
    return NextResponse.json({ rates: FALLBACK_RATES_FROM_MXN, source: "fallback" });
  }
  try {
    const symbols = CURRENCIES.map((c) => c.code).join(",");
    const res = await fetch(
      `https://api.exchangerate.host/latest?base=MXN&symbols=${symbols}&access_key=${env.fxApiKey}`,
      { next: { revalidate: 3600 } }
    );
    const data = await res.json();
    if (data?.rates) {
      const rates: Record<string, number> = { MXN: 1 };
      for (const c of CURRENCIES) {
        rates[c.code] = data.rates[c.code] ?? FALLBACK_RATES_FROM_MXN[c.code as CurrencyCode];
      }
      return NextResponse.json({ rates, source: "live" });
    }
  } catch {
    /* fall through */
  }
  return NextResponse.json({ rates: FALLBACK_RATES_FROM_MXN, source: "fallback" });
}
