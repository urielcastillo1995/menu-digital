import { NextRequest, NextResponse } from "next/server";
import { env, flags } from "@/lib/env";
import { LOCALES, type Locale } from "@/lib/types";
import { LOCALE_LABELS } from "@/lib/i18n";

const MODEL = process.env.ANTHROPIC_CHAT_MODEL || "claude-haiku-5-5";

// Body: { text: string, from: Locale, to?: Locale[] }
// Returns { translations: { en: "...", fr: "...", ... } }
export async function POST(req: NextRequest) {
  const { text, from = "es", to } = await req.json();
  const targets: Locale[] = (to ?? LOCALES).filter((l: Locale) => l !== from);

  if (!text?.trim()) return NextResponse.json({ translations: {} });

  if (!flags.anthropic) {
    // Fallback: mark as needing translation (admin can edit manually).
    const translations: Record<string, string> = {};
    for (const l of targets) translations[l] = `${text}`;
    return NextResponse.json({ translations, source: "fallback" });
  }

  try {
    const langList = targets.map((l) => `"${l}" (${LOCALE_LABELS[l]})`).join(", ");
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": env.anthropicKey!,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 1000,
        system:
          "You are a professional menu translator. Translate the given restaurant menu text. Keep it natural and appetizing. Return ONLY a JSON object mapping each requested language code to its translation, no prose.",
        messages: [
          {
            role: "user",
            content: `Source language: ${from}. Translate this text to: ${langList}.\n\nText: """${text}"""\n\nReturn JSON like {"en":"...","fr":"..."}.`,
          },
        ],
      }),
    });
    const data = await res.json();
    const raw = data?.content?.map((b: { text?: string }) => b.text).join("") ?? "{}";
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    const translations = jsonMatch ? JSON.parse(jsonMatch[0]) : {};
    return NextResponse.json({ translations, source: "ai" });
  } catch {
    const translations: Record<string, string> = {};
    for (const l of targets) translations[l] = text;
    return NextResponse.json({ translations, source: "fallback" });
  }
}
