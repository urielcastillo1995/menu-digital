import type { Role } from "./types";

// ---------------------------------------------------------------------------
// Per-section access control. The owner (RESTAURANT_ADMIN) always sees every
// section; a STAFF member only sees the sections whose key is in their
// `permissions` array. This is the single source of truth used by the sidebar
// (AdminShell), the server guards (requireAccess) and the staff editor.
// ---------------------------------------------------------------------------

export const SECTIONS = [
  { key: "summary", href: "/admin", label: "Resumen", icon: "📊" },
  { key: "orders", href: "/admin/orders", label: "Pedidos", icon: "🧾" },
  { key: "caja", href: "/admin/caja", label: "Caja", icon: "💵" },
  { key: "waiter", href: "/admin/mesero", label: "Mesero", icon: "🛎️" },
  { key: "menu", href: "/admin/menu", label: "Menú", icon: "🍽️" },
  { key: "tags", href: "/admin/tags", label: "Etiquetas", icon: "🏷️" },
  { key: "preview", href: "/admin/preview", label: "Vista previa", icon: "👀" },
  { key: "qr", href: "/admin/qr", label: "QR mesas", icon: "🔳" },
  { key: "compartir", href: "/admin/compartir", label: "Compartir", icon: "📲" },
  { key: "brand", href: "/admin/brand", label: "Marca", icon: "🎨" },
  { key: "analytics", href: "/admin/analytics", label: "Analítica", icon: "📈" },
  { key: "loyalty", href: "/admin/loyalty", label: "Fidelización", icon: "⭐" },
  { key: "staff", href: "/admin/staff", label: "Personal", icon: "👥" },
  { key: "subscription", href: "/admin/subscription", label: "Suscripción", icon: "💳" },
  { key: "compras", href: "/admin/compras", label: "Compras", icon: "🛒" },
  { key: "inventario", href: "/admin/inventario", label: "Inventario", icon: "📦" },
] as const;

export type SectionKey = (typeof SECTIONS)[number]["key"];

export const ALL_SECTIONS: SectionKey[] = SECTIONS.map((s) => s.key);

/** Quick templates the owner can start from, then fine-tune the checkboxes. */
export const PRESETS: { key: string; label: string; hint: string; sections: SectionKey[] }[] = [
  { key: "admin", label: "Administrador", hint: "Acceso total", sections: ALL_SECTIONS },
  { key: "mesero", label: "Mesero", hint: "Tomar pedidos por mesa, ver menú y resumen", sections: ["summary", "waiter", "orders", "menu", "preview", "qr"] },
  { key: "cocina", label: "Cocina", hint: "Solo pedidos y menú", sections: ["orders", "menu"] },
  { key: "caja", label: "Caja", hint: "Cuentas por mesa e impresión de tickets", sections: ["caja", "orders"] },
  { key: "custom", label: "Personalizado", hint: "Tú eliges cada acceso", sections: [] },
];

/** True if a session with this role + permissions may enter the given section. */
export function canAccess(role: Role, permissions: string[] | null | undefined, section: SectionKey): boolean {
  if (role === "RESTAURANT_ADMIN" || role === "SUPER_ADMIN") return true;
  return Array.isArray(permissions) && permissions.includes(section);
}

/** First section a session can land on (used to avoid redirect loops). */
export function firstAllowedHref(role: Role, permissions: string[] | null | undefined): string {
  const hit = SECTIONS.find((s) => canAccess(role, permissions, s.key));
  return hit?.href ?? "/admin/login";
}

/** Normalize an arbitrary input array to known section keys only. */
export function cleanPermissions(input: unknown): SectionKey[] {
  if (!Array.isArray(input)) return [];
  return ALL_SECTIONS.filter((k) => input.includes(k));
}
