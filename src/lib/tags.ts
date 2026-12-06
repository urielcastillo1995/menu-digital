import type { Allergen, Badge, Brand, DietTag, Locale, MenuConfig, TagDef } from "./types";

export const DIET_META: Record<DietTag, { emoji: string; label: Record<Locale, string> }> = {
  vegetarian: { emoji: "🥗", label: { es: "Vegetariano", en: "Vegetarian", fr: "Végétarien", de: "Vegetarisch", pt: "Vegetariano" } },
  vegan: { emoji: "🌱", label: { es: "Vegano", en: "Vegan", fr: "Végane", de: "Vegan", pt: "Vegano" } },
  gluten_free: { emoji: "🌾", label: { es: "Sin gluten", en: "Gluten free", fr: "Sans gluten", de: "Glutenfrei", pt: "Sem glúten" } },
  nut_free: { emoji: "🥜", label: { es: "Sin frutos secos", en: "Nut free", fr: "Sans fruits à coque", de: "Ohne Nüsse", pt: "Sem oleaginosas" } },
  spicy: { emoji: "🌶️", label: { es: "Picante", en: "Spicy", fr: "Épicé", de: "Scharf", pt: "Picante" } },
};

export const ALLERGEN_META: Record<Allergen, { emoji: string; label: Record<Locale, string> }> = {
  gluten: { emoji: "🌾", label: { es: "Gluten", en: "Gluten", fr: "Gluten", de: "Gluten", pt: "Glúten" } },
  nuts: { emoji: "🥜", label: { es: "Frutos secos", en: "Nuts", fr: "Fruits à coque", de: "Nüsse", pt: "Oleaginosas" } },
  dairy: { emoji: "🥛", label: { es: "Lácteos", en: "Dairy", fr: "Produits laitiers", de: "Milch", pt: "Laticínios" } },
  egg: { emoji: "🥚", label: { es: "Huevo", en: "Egg", fr: "Œuf", de: "Ei", pt: "Ovo" } },
  soy: { emoji: "🫘", label: { es: "Soya", en: "Soy", fr: "Soja", de: "Soja", pt: "Soja" } },
  shellfish: { emoji: "🦐", label: { es: "Mariscos", en: "Shellfish", fr: "Crustacés", de: "Schalentiere", pt: "Frutos do mar" } },
  fish: { emoji: "🐟", label: { es: "Pescado", en: "Fish", fr: "Poisson", de: "Fisch", pt: "Peixe" } },
};

export const BADGE_META: Record<Badge, { emoji: string; label: Record<Locale, string> }> = {
  best_seller: { emoji: "🔥", label: { es: "Más vendido", en: "Best seller", fr: "Meilleure vente", de: "Bestseller", pt: "Mais vendido" } },
  chef_recommended: { emoji: "👨‍🍳", label: { es: "Recomendado del chef", en: "Chef's pick", fr: "Choix du chef", de: "Empfehlung des Küchenchefs", pt: "Escolha do chef" } },
  new: { emoji: "✨", label: { es: "Nuevo", en: "New", fr: "Nouveau", de: "Neu", pt: "Novo" } },
};

export function dietLabel(tag: string, l: Locale) {
  const m = DIET_META[tag as DietTag];
  return m ? (m.label[l] ?? m.label.es) : tag;
}
export function allergenLabel(a: string, l: Locale) {
  const m = ALLERGEN_META[a as Allergen];
  return m ? (m.label[l] ?? m.label.es) : a;
}
export function badgeLabel(b: string, l: Locale) {
  const m = BADGE_META[b as Badge];
  return m ? (m.label[l] ?? m.label.es) : b;
}

// --- Customizable menu tags ------------------------------------------------

type TagGroup = "diet" | "allergen" | "badge";
const META: Record<TagGroup, Record<string, { emoji: string; label: Record<Locale, string> }>> = {
  diet: DIET_META, allergen: ALLERGEN_META, badge: BADGE_META,
};

const toDefs = (m: Record<string, { emoji: string; label: Record<Locale, string> }>): TagDef[] =>
  Object.entries(m).map(([key, v]) => ({ key, emoji: v.emoji, label: v.label.es }));

export const DEFAULT_DIET: TagDef[] = toDefs(DIET_META);
export const DEFAULT_ALLERGENS: TagDef[] = toDefs(ALLERGEN_META);
export const DEFAULT_BADGES: TagDef[] = toDefs(BADGE_META);

export interface ResolvedGroup { defs: TagDef[]; custom: boolean }
export interface ResolvedMenu {
  sections: { spice: boolean; diet: boolean; allergens: boolean; badges: boolean };
  diet: ResolvedGroup;
  allergens: ResolvedGroup;
  badges: ResolvedGroup;
}

/** Effective menu config for a restaurant: section toggles + tag option lists. */
export function resolveMenu(brand?: Brand): ResolvedMenu {
  const c: MenuConfig = brand?.menuConfig ?? {};
  const s = c.sections ?? {};
  return {
    sections: {
      spice: s.spice ?? true, diet: s.diet ?? true,
      allergens: s.allergens ?? true, badges: s.badges ?? true,
    },
    diet: { defs: c.diet ?? DEFAULT_DIET, custom: Array.isArray(c.diet) },
    allergens: { defs: c.allergens ?? DEFAULT_ALLERGENS, custom: Array.isArray(c.allergens) },
    badges: { defs: c.badges ?? DEFAULT_BADGES, custom: Array.isArray(c.badges) },
  };
}

/**
 * Emoji + label for a tag key. Untouched default groups keep their translations;
 * a customized group shows the owner's Spanish labels to everyone.
 */
export function tagText(group: TagGroup, key: string, g: ResolvedGroup, l: Locale): { emoji: string; label: string } {
  const def = g.defs.find((d) => d.key === key);
  if (!g.custom) {
    const meta = META[group][key];
    if (meta) return { emoji: meta.emoji, label: meta.label[l] ?? meta.label.es };
  }
  return { emoji: def?.emoji ?? "🏷️", label: def?.label ?? key };
}
