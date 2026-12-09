import { flags } from "./env";
import { getSupabaseAdmin } from "./supabase/server";
import type { LoyaltyConfig, LoyaltyCustomer, LoyaltyEvent, LoyaltyRewardType, LoyaltyRewardAppliesTo } from "./types";

// ---------------------------------------------------------------------------
// Loyalty / stamp card — Supabase-only (no demo mode needed for this feature)
// ---------------------------------------------------------------------------

function admin() {
  return getSupabaseAdmin();
}

// ── Config ──────────────────────────────────────────────────────────────────

export async function getLoyaltyConfig(restaurantId: string): Promise<LoyaltyConfig | null> {
  if (!flags.supabase) return null;
  const db = admin();
  if (!db) return null;
  const { data } = await db.from("loyalty_config").select("*").eq("restaurant_id", restaurantId).single();
  if (!data) return null;
  return mapConfig(data);
}

export async function saveLoyaltyConfig(
  restaurantId: string,
  patch: Partial<Omit<LoyaltyConfig, "id" | "restaurantId">>
): Promise<LoyaltyConfig | null> {
  if (!flags.supabase) return null;
  const db = admin();
  if (!db) return null;
  const row: Record<string, unknown> = { restaurant_id: restaurantId };
  if (patch.active !== undefined) row.active = patch.active;
  if (patch.stampsRequired !== undefined) row.stamps_required = patch.stampsRequired;
  if (patch.minPurchase !== undefined) row.min_purchase = patch.minPurchase;
  if (patch.rewardDescription !== undefined) row.reward_description = patch.rewardDescription;
  if (patch.rewardProductId !== undefined) row.reward_product_id = patch.rewardProductId;
  if (patch.rewardType !== undefined) row.reward_type = patch.rewardType;
  if (patch.rewardValue !== undefined) row.reward_value = patch.rewardValue;
  if (patch.rewardAppliesTo !== undefined) row.reward_applies_to = patch.rewardAppliesTo;
  const { data } = await db.from("loyalty_config").upsert(row, { onConflict: "restaurant_id" }).select().single();
  if (!data) return null;
  return mapConfig(data);
}

function mapConfig(data: Record<string, unknown>): LoyaltyConfig {
  return {
    id: data.id as string,
    restaurantId: data.restaurant_id as string,
    active: data.active as boolean,
    stampsRequired: data.stamps_required as number,
    minPurchase: Number(data.min_purchase),
    rewardDescription: data.reward_description as string,
    rewardProductId: (data.reward_product_id as string | null) ?? null,
    rewardType: (data.reward_type as LoyaltyRewardType) ?? "product",
    rewardValue: Number(data.reward_value ?? 0),
    rewardAppliesTo: (data.reward_applies_to as LoyaltyRewardAppliesTo) ?? "cart",
  };
}

// ── Customers ────────────────────────────────────────────────────────────────

export async function getLoyaltyCustomers(restaurantId: string): Promise<LoyaltyCustomer[]> {
  if (!flags.supabase) return [];
  const db = admin();
  if (!db) return [];
  const { data } = await db
    .from("loyalty_customers")
    .select("*")
    .eq("restaurant_id", restaurantId)
    .order("created_at", { ascending: false });
  return (data ?? []).map(mapCustomer);
}

export async function getLoyaltyCustomerById(id: string): Promise<LoyaltyCustomer | null> {
  if (!flags.supabase) return null;
  const db = admin();
  if (!db) return null;
  const { data } = await db.from("loyalty_customers").select("*").eq("id", id).single();
  return data ? mapCustomer(data) : null;
}

export async function getLoyaltyCustomerByPhone(
  restaurantId: string,
  phone: string
): Promise<LoyaltyCustomer | null> {
  if (!flags.supabase) return null;
  const db = admin();
  if (!db) return null;
  const clean = phone.replace(/\s/g, "");
  const { data } = await db
    .from("loyalty_customers")
    .select("*")
    .eq("restaurant_id", restaurantId)
    .eq("phone", clean)
    .single();
  return data ? mapCustomer(data) : null;
}

export async function getLoyaltyEvents(customerId: string): Promise<LoyaltyEvent[]> {
  if (!flags.supabase) return [];
  const db = admin();
  if (!db) return [];
  const { data } = await db
    .from("loyalty_events")
    .select("*")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });
  return (data ?? []).map(mapEvent);
}

// ── Discount calculation ─────────────────────────────────────────────────────

/** Returns the discount amount in currency given a config and cart subtotal. */
export function calcLoyaltyDiscount(config: LoyaltyConfig, subtotal: number): number {
  if (config.rewardType === "product") return 0; // product reward has no monetary value here
  if (config.rewardType === "fixed") return Math.min(config.rewardValue, subtotal);
  if (config.rewardType === "percent") return Math.round((subtotal * config.rewardValue) / 100 * 100) / 100;
  return 0;
}

// ── Stamp award ──────────────────────────────────────────────────────────────

export async function awardStamp(opts: {
  restaurantId: string;
  phone: string;
  name?: string;
  orderId?: string;
  orderTotal: number;
}): Promise<{ customer: LoyaltyCustomer; awarded: boolean; newTotal: number }> {
  const { restaurantId, phone, name, orderId, orderTotal } = opts;

  const config = await getLoyaltyConfig(restaurantId);
  if (!config || !config.active) return { customer: await ensureCustomer(restaurantId, phone, name), awarded: false, newTotal: 0 };
  if (orderTotal < config.minPurchase) return { customer: await ensureCustomer(restaurantId, phone, name), awarded: false, newTotal: 0 };

  const db = admin()!;
  const customer = await ensureCustomer(restaurantId, phone, name);

  // Check if this order already has a stamp (idempotency)
  if (orderId) {
    const { data: existing } = await db
      .from("loyalty_events")
      .select("id")
      .eq("customer_id", customer.id)
      .eq("order_id", orderId)
      .single();
    if (existing) return { customer, awarded: false, newTotal: customer.stamps };
  }

  const newStamps = customer.stamps + 1;
  const newTotal = customer.totalEarned + 1;

  // Insert event
  await db.from("loyalty_events").insert({
    customer_id: customer.id,
    restaurant_id: restaurantId,
    order_id: orderId ?? null,
    delta: 1,
    reason: null,
  });

  // Update customer counters
  await db.from("loyalty_customers").update({ stamps: newStamps, total_earned: newTotal }).eq("id", customer.id);

  return {
    customer: { ...customer, stamps: newStamps, totalEarned: newTotal },
    awarded: true,
    newTotal: newStamps,
  };
}

// ── Manual adjustment ────────────────────────────────────────────────────────

export async function adjustStampsManually(opts: {
  customerId: string;
  restaurantId: string;
  delta: number;
  reason: string;
}): Promise<LoyaltyCustomer | null> {
  if (!flags.supabase) return null;
  const db = admin();
  if (!db) return null;
  const { customerId, restaurantId, delta, reason } = opts;

  const { data: cur } = await db.from("loyalty_customers").select("stamps, total_earned").eq("id", customerId).single();
  if (!cur) return null;

  const newStamps = Math.max(0, cur.stamps + delta);
  const newTotal = delta > 0 ? cur.total_earned + delta : cur.total_earned;

  await db.from("loyalty_events").insert({ customer_id: customerId, restaurant_id: restaurantId, order_id: null, delta, reason });
  const { data } = await db.from("loyalty_customers").update({ stamps: newStamps, total_earned: newTotal }).eq("id", customerId).select().single();
  return data ? mapCustomer(data) : null;
}

// ── Redeem reward ────────────────────────────────────────────────────────────

export async function redeemReward(opts: {
  customerId: string;
  restaurantId: string;
}): Promise<LoyaltyCustomer | null> {
  if (!flags.supabase) return null;
  const db = admin();
  if (!db) return null;
  const { customerId, restaurantId } = opts;

  const config = await getLoyaltyConfig(restaurantId);
  if (!config) return null;

  const { data: cur } = await db.from("loyalty_customers").select("stamps, redeemed_count").eq("id", customerId).single();
  if (!cur || cur.stamps < config.stampsRequired) return null;

  const newStamps = cur.stamps - config.stampsRequired;
  const newRedeemed = cur.redeemed_count + 1;

  await db.from("loyalty_events").insert({
    customer_id: customerId,
    restaurant_id: restaurantId,
    order_id: null,
    delta: -config.stampsRequired,
    reason: `Canje #${newRedeemed}: ${config.rewardDescription}`,
  });
  const { data } = await db
    .from("loyalty_customers")
    .update({ stamps: newStamps, redeemed_count: newRedeemed })
    .eq("id", customerId)
    .select()
    .single();
  return data ? mapCustomer(data) : null;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

async function ensureCustomer(restaurantId: string, phone: string, name?: string): Promise<LoyaltyCustomer> {
  const db = admin()!;
  const clean = phone.replace(/\s/g, "");
  const { data: existing } = await db
    .from("loyalty_customers")
    .select("*")
    .eq("restaurant_id", restaurantId)
    .eq("phone", clean)
    .single();
  if (existing) {
    if (name && !existing.name) {
      await db.from("loyalty_customers").update({ name }).eq("id", existing.id);
      return mapCustomer({ ...existing, name });
    }
    return mapCustomer(existing);
  }
  const { data: created } = await db
    .from("loyalty_customers")
    .insert({ restaurant_id: restaurantId, phone: clean, name: name ?? null, stamps: 0, total_earned: 0, redeemed_count: 0 })
    .select()
    .single();
  return mapCustomer(created);
}

function mapCustomer(d: Record<string, unknown>): LoyaltyCustomer {
  return {
    id: d.id as string,
    restaurantId: d.restaurant_id as string,
    phone: d.phone as string,
    name: (d.name as string | null) ?? null,
    stamps: d.stamps as number,
    totalEarned: d.total_earned as number,
    redeemedCount: d.redeemed_count as number,
    createdAt: d.created_at as string,
  };
}

function mapEvent(d: Record<string, unknown>): LoyaltyEvent {
  return {
    id: d.id as string,
    customerId: d.customer_id as string,
    restaurantId: d.restaurant_id as string,
    orderId: (d.order_id as string | null) ?? null,
    delta: d.delta as number,
    reason: (d.reason as string | null) ?? null,
    createdAt: d.created_at as string,
  };
}
