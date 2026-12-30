// ---------------------------------------------------------------------------
// Domain model — mirrors the Supabase schema (see supabase/schema.sql).
// Used across demo mode (seed data) and live mode (Supabase).
// ---------------------------------------------------------------------------

export type Locale = "es" | "en" | "fr" | "de" | "pt";
export const LOCALES: Locale[] = ["es", "en", "fr", "de", "pt"];

export type CurrencyCode = "MXN" | "USD" | "EUR" | "CAD" | "GBP" | "BRL";

export type PlanId = "pro";
export type SubscriptionStatus = "trialing" | "active" | "past_due" | "canceled" | "limited";
export type BillingPeriod = "monthly" | "annual";

export type Role = "SUPER_ADMIN" | "RESTAURANT_ADMIN" | "STAFF";

export type OrderType = "dine_in" | "pickup" | "delivery" | "walk_in";
export type OrderStatus = "pending_confirmation" | "received" | "preparing" | "ready" | "dispatched" | "delivered" | "canceled";
export type PaymentMethod = "card" | "transfer" | "cash" | "cod"; // cod = cash/card on delivery
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type PaymentProcessor = "stripe" | "mercadopago" | "manual";

export type Allergen =
  | "gluten"
  | "nuts"
  | "dairy"
  | "egg"
  | "soy"
  | "shellfish"
  | "fish";

export type DietTag = "vegetarian" | "vegan" | "gluten_free" | "nut_free" | "spicy";

export type Badge = "best_seller" | "chef_recommended" | "new";

/**
 * Upsell / combo option the diner can choose when adding a product.
 * e.g. "Hazlo combo" (+$45) with papas + refresco. `price` is the surcharge
 * added on top of the product's base price; `productIds` are the included
 * products (for display and linkage).
 */
export interface UpsellOption {
  id: string;
  name: I18nText;
  price: number;
  productIds: string[];
}

export interface ModifierOption {
  id: string;
  name: I18nText;
  price?: number; // extra cost (0 = included)
}

export interface ModifierGroup {
  id: string;
  name: I18nText;
  required: boolean;
  min: number; // 0 = optional, 1+ = required min
  max: number; // 1 = single-select (radio), >1 = multi-select (checkbox)
  options: ModifierOption[];
}

/** Translatable text: a map of locale -> string. `es` is always the base. */
export type I18nText = Partial<Record<Locale, string>> & { es: string };

export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export interface DayHours {
  closed: boolean;
  open: string; // "13:00"
  close: string; // "23:00"
}
export type WeeklyHours = Record<Weekday, DayHours>;

export type MenuLayout = "grid" | "list" | "minimal";
export type CardRadius = "sm" | "md" | "lg" | "xl";
export type CardShadow = "none" | "sm" | "md";
export type FontKey = "inter" | "playfair" | "oswald" | "lato" | "cormorant";

export interface Brand {
  logoUrl?: string;
  bannerUrl?: string;
  primaryColor: string; // hex, drives --brand
  accentColor?: string;
  fontFamily?: FontKey;
  bgColor?: string;        // page background
  cardBg?: string;         // product card background
  cardRadius?: CardRadius; // border-radius of product cards
  cardShadow?: CardShadow; // shadow of product cards
  productLayout?: MenuLayout; // how products are displayed
  categoryBarBg?: string;
  textColor?: string;
  floatImages?: boolean;
  showWhatsappFloat?: boolean;  // background of the category chips bar
  description?: I18nText;
  hoursWeekly?: WeeklyHours; // structured opening hours (stored in brand jsonb)
  transfer?: { bank?: string; clabe?: string; holder?: string }; // datos para pago por transferencia
  payments?: { transfer?: boolean; card?: boolean }; // métodos de pago habilitados (efectivo siempre)
  cardProcessor?: "mercadopago" | "stripe"; // which processor handles card payments
  mpPublicKey?: string; // Mercado Pago public key (NOT secret) — used by the embedded card form
  stripePublicKey?: string; // Stripe publishable key (NOT secret) — used by the embedded card form
  menuConfig?: MenuConfig; // customización de etiquetas del menú (secciones + opciones)
  promos?: string[]; // hasta 3 imágenes para el carrusel de promociones en el menú
  manualClosedDate?: string; // ISO date (YYYY-MM-DD) of a one-day override closure; auto-expires next day
  enabledOrderTypes?: OrderType[]; // which order types appear in the diner cart (defaults to all 3 when absent)
  pickupBonus?: string; // optional incentive message shown when the diner selects pickup, e.g. "¡Te regalamos un refresco!"
  kiosk?: {
    enabled?: boolean;
    payAtCounter?: boolean; // show "pay at counter" option
    payByCard?: boolean;    // show physical terminal option
    terminalType?: "clip" | "mercadopago_point" | "other"; // physical terminal brand
    terminalNote?: string;  // instructions shown to customer when paying by card
    mpPointDeviceId?: string; // Mercado Pago Point device ID (from MP dashboard)
  };
}

/** A custom menu tag the owner can edit (diet, allergen or badge). Label in es. */
export interface TagDef {
  key: string;
  emoji: string;
  label: string;
}

export interface MenuConfig {
  sections?: { spice?: boolean; diet?: boolean; allergens?: boolean; badges?: boolean };
  diet?: TagDef[];      // when present, replaces the default diet list
  allergens?: TagDef[];
  badges?: TagDef[];
}

export interface Restaurant {
  id: string;
  slug: string; // subdomain / path identifier
  name: string;
  brand: Brand;
  baseCurrency: CurrencyCode;
  plan: PlanId;
  processor?: PaymentProcessor;
  address?: string;
  phone?: string;
  socials?: { instagram?: string; facebook?: string; whatsapp?: string };
  hours?: string;
  tipPresets: number[]; // e.g. [0, 10, 15, 20]
  taxIncluded: boolean; // IVA incluido en precios
  deliveryFee: number;
  deliveryEtaMin?: number;
  active: boolean;
  ownerId?: string;
  /** True when the owner has saved a Mercado Pago access token (the token
   *  itself is server-only and never sent to the client). */
  mpConfigured?: boolean;
  /** True when the owner has saved a Stripe secret key (server-only). */
  stripeConfigured?: boolean;
  /** Features blocked by super-admin for this restaurant */
  blockedFeatures?: RestaurantFeature[];
}

export type RestaurantFeature =
  | "dine_in"
  | "takeout"
  | "delivery"
  | "loyalty"
  | "promotions"
  | "kitchen_display"
  | "carousel_3d"
  | "carousel_h"
  | "branches";

export type CategoryLayout = "grid" | "list" | "carousel3d" | "carouselH";

export interface Category {
  id: string;
  restaurantId: string;
  name: I18nText;
  order: number;
  visible?: boolean; // hide from the diner menu without deleting
  schedule?: { start: string; end: string } | null; // only visible in this time window (HH:MM); null = always
  layout?: CategoryLayout;
  skipKitchen?: boolean; // items go straight to "ready" without passing through kitchen
}

export interface Product {
  id: string;
  restaurantId: string;
  categoryId: string;
  name: I18nText;
  description: I18nText;
  /** "includes" / ingredients shown on the back of the flip card */
  ingredients: I18nText;
  price: number; // in restaurant base currency
  imageUrl?: string;
  videoUrl?: string;
  allergens: string[]; // tag keys (built-in or custom)
  dietTags: string[];
  badges: string[];
  spiceLevel: 0 | 1 | 2 | 3;
  available: boolean;
  visible?: boolean; // hide from the diner menu without deleting
  order: number;
  upsells?: UpsellOption[]; // combos / extras offered at add-to-cart
  modifierGroups?: ModifierGroup[]; // grouped required/optional add-ons (like Rappi/Uber Eats)
  suggestAtCheckout?: boolean; // offer this product when the table asks for the bill
  inventoryItemId?: string | null; // linked inventory_items.id (optional)
  inventoryQty?: number; // units consumed per serving (default 1)
}

export type TableShape = "square" | "circle" | "rectangle";

export interface Table {
  id: string;
  restaurantId: string;
  label: string; // "Mesa 5"
  code: string; // QR code identifier
  room: string;        // sala: "Principal", "Terraza", etc.
  shape: TableShape;   // forma visual de la mesa
  capacity: number;    // personas
  posX: number;        // columna en el plano (0-based)
  posY: number;        // fila en el plano (0-based)
}

// --- Shared table ordering (varias personas en una mesa) -------------------

/** One line a diner picked, mirrors the client cart line. */
export interface TableItem {
  productId: string;
  upsellId?: string;
  name: string;
  unitPrice: number;
  qty: number;
  notes?: string;
  forName?: string; // who the dish is for, when ordering on behalf of someone
}

export interface TableParticipant {
  id: string;
  name: string;
  items: TableItem[];
  ready: boolean;
  joinedAt: string;
}

export type TableSessionStatus = "reserved" | "open" | "ordered" | "closed";

export interface PaidEater {
  eater: string;
  method: "cash" | "card" | "transfer";
  paidAt: string;
}

export interface TableSession {
  id: string;
  restaurantId: string;
  mesa: string; // the ?mesa= identifier from the QR
  partySize: number; // how many people the first scanner said are at the table
  status: TableSessionStatus; // open = ordering/eating, closed = bill requested
  participants: TableParticipant[];
  orderId?: string; // the latest combined order (legacy / convenience)
  orderIds: string[]; // one order per round sent to the kitchen
  history: TableItem[]; // every item sent across all rounds (forName = eater) — for the bill
  paidEaters: PaidEater[]; // who has paid and how
  cancelRequests?: CancelRequest[]; // waiter-requested cancellations pending caja approval
  arrivalTime?: string; // for a "reserved" table: when the party is expected
  createdAt: string;
}

export interface CancelRequest {
  id: string; // unique request id
  productId: string;
  productName: string;
  forName: string;
  qty: number;
  requestedBy: string; // waiter name
  requestedAt: string;
  status: "pending" | "approved" | "rejected";
}

export interface OrderModifier {
  groupName: string;
  optionName: string;
  price: number;
}

export interface OrderItem {
  productId: string;
  name: string; // snapshot in diner's locale
  qty: number;
  unitPrice: number; // snapshot at order time
  notes?: string;
  modifiers?: OrderModifier[];
}

export interface Order {
  id: string;
  restaurantId: string;
  type: OrderType;
  status: OrderStatus;
  items: OrderItem[];
  subtotal: number;
  tip: number;
  deliveryFee: number;
  total: number;
  currency: CurrencyCode;
  tableLabel?: string;
  pickupTime?: string; // for pickup: pickup time; for "comer aquí": arrival time
  partySize?: number; // for "comer aquí" (dine_in) reservations: how many people
  deliveryAddress?: string;
  deliveryMapsUrl?: string; // "compartir mi ubicación" → Google Maps link
  customerName?: string;
  customerPhone?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  processor: PaymentProcessor;
  cancelReason?: string; // reason shown to the diner when Caja rejects the order
  etaNote?: string; // ETA set by caja at confirmation: "30 min" for delivery, "3:00 PM" for pickup
  pendingAdditions?: OrderItem[]; // items added by client after confirmation, waiting for caja approval
  loyaltyRedeemed?: boolean; // true when a loyalty reward was applied at checkout
  loyaltyDiscount?: number; // amount discounted (already reflected in total)
  loyaltyCustomerId?: string; // id in loyalty_customers table
  loyaltyRewardDescription?: string; // human-readable reward claimed (e.g. "Margarita gratis")
  createdAt: string;
}

export interface Subscription {
  restaurantId: string;
  plan: PlanId;
  period: BillingPeriod;
  status: SubscriptionStatus;
  trialStart?: string;
  trialEnd?: string;
  nextBilling?: string;
  adminNotes?: string;
}

export interface AnalyticsEvent {
  id: string;
  restaurantId: string;
  type: "view" | "filter" | "chat" | "add_to_cart" | "order";
  productId?: string;
  payload?: Record<string, unknown>;
  createdAt: string;
}

export interface StaffUser {
  id: string;
  restaurantId: string;
  email: string;
  name: string;
  role: Role;
  /** Section keys this staff member may access (see lib/permissions). Empty for admins (they see all). */
  permissions: string[];
}

// --- Plan definitions (business model) -------------------------------------

export interface PlanDef {
  id: PlanId;
  name: string;
  priceMonthly: number; // MXN, tentative
  priceAnnual: number; // MXN/yr
  maxProducts: number | null; // null = unlimited
  video: boolean;
  languages: number;
  currencyConverter: boolean;
  chatbot: "none" | "basic" | "advanced";
  analytics: "basic" | "full" | "export";
  branches: number | "multi";
  customDomain: boolean;
  support: string;
}

// --- Loyalty / stamp card ----------------------------------------------------

export type LoyaltyRewardType = "product" | "fixed" | "percent";
export type LoyaltyRewardAppliesTo = "cart" | "product";

export interface LoyaltyConfig {
  id: string;
  restaurantId: string;
  active: boolean;
  stampsRequired: number;
  minPurchase: number;
  rewardDescription: string;
  rewardProductId: string | null;
  rewardType: LoyaltyRewardType;
  rewardValue: number;
  rewardAppliesTo: LoyaltyRewardAppliesTo;
}

export interface LoyaltyCustomer {
  id: string;
  restaurantId: string;
  phone: string;
  name: string | null;
  stamps: number;
  totalEarned: number;
  redeemedCount: number;
  createdAt: string;
}

export interface LoyaltyEvent {
  id: string;
  customerId: string;
  restaurantId: string;
  orderId: string | null;
  delta: number;
  reason: string | null;
  createdAt: string;
}
