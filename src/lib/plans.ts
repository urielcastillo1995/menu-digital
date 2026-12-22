import type { PlanDef, PlanId } from "./types";

export const PLANS: Record<PlanId, PlanDef> = {
  pro: {
    id: "pro",
    name: "MenuDigital Pro",
    priceMonthly: 350,
    priceAnnual: 2500,
    maxProducts: null,
    video: true,
    languages: 5,
    currencyConverter: true,
    chatbot: "basic",
    analytics: "full",
    branches: 1,
    customDomain: false,
    support: "Chat y email",
  },
};

export const PLAN_LIST = Object.values(PLANS);

export const PLAN_FEATURES = {
  menu: [
    "Productos y categorías ilimitadas",
    "Complementos y modificadores",
    "Carrusel y arco 3D por categoría",
    "Personalización visual completa (colores, tipografía, layout)",
    "Imágenes flotantes animadas",
    "Video en productos",
    "Importar menú por Excel/CSV",
  ],
  orders: [
    "Comer aquí (mesas QR)",
    "Para llevar",
    "Domicilio",
    "Caja / punto de venta",
    "Aviso por WhatsApp al cliente",
    "Seguimiento de pedido en tiempo real",
  ],
  loyalty: [
    "Sistema de puntos",
    "Tarjeta de sellos digital",
    "Cupones de descuento",
    "Niveles VIP (bronce, plata, oro)",
    "Promo de cumpleaños automática",
  ],
  management: [
    "Analítica completa con exportación",
    "Gestión de personal y roles",
    "Gestión de mesas",
    "Múltiples métodos de pago",
    "Menú en 5 idiomas",
    "Panel de administración completo",
  ],
};

export const TRIAL_DAYS = 14;

export const PLAN_LIST_ORDERED = PLAN_LIST;

/** Capabilities gated by a restaurant's plan. */
export function planCaps(plan: string) {
  const p = PLANS[plan as PlanId] ?? PLANS["pro"];
  return {
    video: p.video,
    maxLanguages: p.languages,
    currencyConverter: p.currencyConverter,
    chatbot: p.chatbot,
    unlimitedProducts: p.maxProducts === null,
    maxProducts: p.maxProducts,
    analytics: p.analytics,
  };
}
