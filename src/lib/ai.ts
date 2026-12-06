import { env, flags } from "./env";
import { t } from "./i18n";
import { dietLabel, allergenLabel } from "./tags";
import type { Locale, Product } from "./types";

const CHAT_MODEL = process.env.ANTHROPIC_CHAT_MODEL || "claude-haiku-5-5";

/** Build a compact text context of the menu for grounding (RAG retrieval step). */
export function buildMenuContext(products: Product[], locale: Locale): string {
  return products
    .map((p) => {
      const diet = p.dietTags.map((d) => dietLabel(d, locale)).join(", ") || "—";
      const allg = p.allergens.map((a) => allergenLabel(a, locale)).join(", ") || "—";
      return [
        `• ${t(p.name, locale)} ($${p.price})`,
        `  ${t(p.description, locale)}`,
        `  ${t(p.ingredients, locale)}`,
        `  Dieta: ${diet}. Alérgenos: ${allg}. ${p.available ? "" : "(AGOTADO)"}`,
      ].join("\n");
    })
    .join("\n");
}

/** Keyword retrieval: rank products relevant to the query (simple lexical RAG). */
export function retrieve(products: Product[], query: string, locale: Locale, k = 6): Product[] {
  const q = query.toLowerCase();
  const terms = q.split(/\s+/).filter((w) => w.length > 2);
  const scored = products.map((p) => {
    const hay = (
      t(p.name, locale) + " " + t(p.description, locale) + " " +
      t(p.ingredients, locale) + " " + p.dietTags.join(" ") + " " + p.allergens.join(" ")
    ).toLowerCase();
    let score = 0;
    for (const term of terms) if (hay.includes(term)) score += 1;
    return { p, score };
  });
  const hits = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score);
  return (hits.length ? hits : scored).slice(0, k).map((s) => s.p);
}

const SYSTEM = (restaurantName: string, locale: Locale) =>
  `Eres el asistente del restaurante "${restaurantName}". Responde SOLO sobre este menú y restaurante, usando únicamente la información del contexto. No inventes platillos, precios ni ingredientes. Si algo no está en el menú, dilo y ofrece alternativas del menú. Sé breve, cálido y útil. Responde SIEMPRE en el idioma con código "${locale}".`;

interface ChatMsg { role: "user" | "assistant"; content: string }

/** Call Claude (Messages API via fetch) with the retrieved menu context. */
export async function claudeChat(
  restaurantName: string,
  products: Product[],
  messages: ChatMsg[],
  locale: Locale
): Promise<string | null> {
  if (!flags.anthropic) return null;
  const lastUser = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
  const ctx = buildMenuContext(retrieve(products, lastUser, locale), locale);

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": env.anthropicKey!,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: CHAT_MODEL,
        max_tokens: 500,
        system: SYSTEM(restaurantName, locale),
        messages: [
          { role: "user", content: `CONTEXTO DEL MENÚ:\n${ctx}` },
          { role: "assistant", content: "Entendido, responderé solo con base en este menú." },
          ...messages.map((m) => ({ role: m.role, content: m.content })),
        ],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.content?.map((b: { text?: string }) => b.text).filter(Boolean).join("\n");
    return text || null;
  } catch {
    return null;
  }
}

/** Offline heuristic fallback — grounded in the menu, no API key needed. */
export function heuristicAnswer(products: Product[], query: string, locale: Locale): string {
  const q = query.toLowerCase();
  const avail = products.filter((p) => p.available);

  const match = (pred: (p: Product) => boolean, intro: string) => {
    const list = avail.filter(pred);
    if (!list.length) return null;
    return `${intro}\n` + list.map((p) => `• ${t(p.name, locale)} — $${p.price}`).join("\n");
  };

  if (/(veg|vegg|vegetari|plant)/.test(q)) {
    const r = match((p) => p.dietTags.includes("vegetarian") || p.dietTags.includes("vegan"),
      locale === "en" ? "These are vegetarian/vegan:" : "Estas opciones son vegetarianas/veganas:");
    if (r) return r;
  }
  if (/(vegan|vegano|végane)/.test(q)) {
    const r = match((p) => p.dietTags.includes("vegan"), locale === "en" ? "Vegan options:" : "Opciones veganas:");
    if (r) return r;
  }
  if (/(gluten)/.test(q)) {
    const r = match((p) => p.dietTags.includes("gluten_free"), locale === "en" ? "Gluten-free:" : "Sin gluten:");
    if (r) return r;
  }
  if (/(nut|nuez|frutos secos|cacahu|allerg|alérg|alerg)/.test(q)) {
    const r = match((p) => p.allergens.length === 0,
      locale === "en" ? "No declared allergens:" : "Sin alérgenos declarados:");
    if (r) return r;
  }
  if (/(recomien|recommend|mejor|best|popular|probar|try)/.test(q)) {
    const r = match((p) => p.badges.length > 0,
      locale === "en" ? "I'd recommend:" : "Te recomiendo:");
    if (r) return r;
  }
  if (/(picante|spicy|épic|scharf)/.test(q)) {
    const r = match((p) => p.spiceLevel > 0, locale === "en" ? "Spicy dishes:" : "Platillos picantes:");
    if (r) return r;
  }

  // Ingredient lookup by product name mention
  const named = products.find((p) => q.includes(t(p.name, locale).toLowerCase().split(" ")[0]));
  if (named) {
    return `${t(named.name, locale)}:\n${t(named.ingredients, locale)}\n$${named.price}`;
  }

  const top = avail.filter((p) => p.badges.length).slice(0, 3);
  const suggestions = (top.length ? top : avail.slice(0, 3))
    .map((p) => `• ${t(p.name, locale)}`).join("\n");
  return (locale === "en"
    ? "I can help with ingredients, veggie/gluten-free options and recommendations. Some favorites:\n"
    : "Puedo ayudarte con ingredientes, opciones veggie/sin gluten y recomendaciones. Algunos favoritos:\n") + suggestions;
}

export { CHAT_MODEL };
