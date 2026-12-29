import { flags } from "./env";
import { getSupabaseServer, getSupabaseAdmin } from "./supabase/server";
import {
  DEMO_RESTAURANTS, DEMO_CATEGORIES, DEMO_PRODUCTS, DEMO_TABLES,
  DEMO_ORDERS, DEMO_SUBSCRIPTION, DEMO_STAFF,
} from "./seed";
import { PLANS } from "./plans";
import type {
  Restaurant, Category, Product, Order, OrderItem, Subscription, StaffUser,
  AnalyticsEvent, OrderStatus, Brand, I18nText, Table,
  TableSession, TableParticipant, TableItem, PlanId, PlanDef,
} from "./types";

/** Returns plan definitions merged with any overrides saved in platform_config. */
export async function getEffectivePlans(): Promise<Record<PlanId, PlanDef>> {
  const plans = { ...PLANS };
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const { data } = await admin.from("platform_config").select("value").eq("key", "plans").maybeSingle();
      if (data?.value) {
        const overrides = data.value as Partial<Record<PlanId, PlanDef>>;
        for (const id of Object.keys(overrides) as PlanId[]) {
          if (plans[id]) plans[id] = { ...plans[id], ...overrides[id] };
        }
      }
    }
  }
  return plans;
}

// ---------------------------------------------------------------------------
// In-memory mutable store for DEMO mode (and a dev cache). Survives HMR via
// globalThis. In live mode, writes go to Supabase via the service-role client.
// ---------------------------------------------------------------------------

interface Store {
  restaurants: Restaurant[];
  categories: Category[];
  products: Product[];
  orders: Order[];
  analytics: AnalyticsEvent[];
  tables: Table[];
  tableSessions: TableSession[];
}

const g = globalThis as unknown as { __menuStore?: Store };
function store(): Store {
  if (!g.__menuStore) {
    g.__menuStore = {
      restaurants: DEMO_RESTAURANTS.map((r) => ({ ...r })),
      categories: DEMO_CATEGORIES.map((c) => ({ ...c })),
      products: DEMO_PRODUCTS.map((p) => ({ ...p })),
      orders: DEMO_ORDERS.map((o) => ({ ...o })),
      analytics: [],
      tables: DEMO_TABLES.map((t) => ({ ...t })),
      tableSessions: [],
    };
  }
  // Backfill fields added after a cached store was created (survives HMR).
  if (!g.__menuStore.tables) g.__menuStore.tables = DEMO_TABLES.map((t) => ({ ...t }));
  if (!g.__menuStore.tableSessions) g.__menuStore.tableSessions = [];
  return g.__menuStore;
}

function genId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

// Resolve the real tenant for an admin session. In live mode the session's
// demo restaurantId ("r_terraza") won't match the Supabase UUID, so we resolve
// by slug and fall back to the first restaurant.
import type { Session } from "./admin-auth";

export async function getActiveRestaurant(session: Session): Promise<Restaurant | null> {
  if (session.restaurantSlug) {
    const bySlug = await getRestaurantBySlug(session.restaurantSlug);
    if (bySlug) return bySlug;
  }
  const all = await getRestaurants();
  return all.find((r) => r.id === session.restaurantId) ?? all[0] ?? null;
}

export async function resolveRestaurantId(session: Session): Promise<string | null> {
  const r = await getActiveRestaurant(session);
  return r?.id ?? null;
}

// --- Mappers (Supabase snake_case rows -> domain types) --------------------

/* eslint-disable @typescript-eslint/no-explicit-any */
function mapRestaurant(r: any): Restaurant {
  return {
    id: r.id, slug: r.slug, name: r.name, brand: r.brand ?? { primaryColor: "#E8552A" },
    baseCurrency: r.base_currency, plan: r.plan, processor: r.processor,
    address: r.address, phone: r.phone, socials: r.socials, hours: r.hours,
    tipPresets: r.tip_presets ?? [0, 10, 15, 20], taxIncluded: r.tax_included ?? true,
    deliveryFee: r.delivery_fee ?? 0, deliveryEtaMin: r.delivery_eta_min, active: r.active ?? true,
    ownerId: r.owner_id ?? undefined,
    mpConfigured: Boolean(r.mp_access_token),
    stripeConfigured: Boolean(r.stripe_secret_key),
    blockedFeatures: r.blocked_features ?? [],
  };
}
function mapCategory(c: any): Category {
  return { id: c.id, restaurantId: c.restaurant_id, name: c.name, order: c.sort_order, visible: c.visible ?? true, schedule: c.schedule ?? null, layout: c.layout ?? "grid", skipKitchen: c.skip_kitchen ?? false };
}
function mapProduct(p: any): Product {
  return {
    id: p.id, restaurantId: p.restaurant_id, categoryId: p.category_id,
    name: p.name, description: p.description, ingredients: p.ingredients,
    price: Number(p.price), imageUrl: p.image_url, videoUrl: p.video_url,
    allergens: p.allergens ?? [], dietTags: p.diet_tags ?? [], badges: p.badges ?? [],
    spiceLevel: p.spice_level ?? 0, available: p.available ?? true, visible: p.visible ?? true,
    order: p.sort_order ?? 0, upsells: p.upsells ?? [],
    modifierGroups: p.modifier_groups ?? [],
    suggestAtCheckout: p.suggest_at_checkout ?? false,
    inventoryItemId: p.inventory_item_id ?? null,
    inventoryQty: p.inventory_qty ?? 1,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// --- Reads ------------------------------------------------------------------

export async function getRestaurantBySlug(slug: string): Promise<Restaurant | null> {
  if (flags.supabase) {
    const sb = await getSupabaseServer();
    const { data } = await sb!.from("restaurants").select("*").eq("slug", slug).maybeSingle();
    return data ? mapRestaurant(data) : null;
  }
  return store().restaurants.find((r) => r.slug === slug) ?? null;
}

export async function getRestaurants(): Promise<Restaurant[]> {
  if (flags.supabase) {
    const sb = await getSupabaseServer();
    const { data } = await sb!.from("restaurants").select("*").order("name");
    return (data ?? []).map(mapRestaurant);
  }
  return store().restaurants;
}

export async function getBranches(ownerId: string): Promise<Restaurant[]> {
  if (!flags.supabase || !ownerId) return [];
  const admin = await getSupabaseAdmin();
  const { data } = await admin!.from("restaurants").select("*").eq("owner_id", ownerId).order("name");
  return (data ?? []).map(mapRestaurant);
}

export async function createBranch(ownerId: string, name: string, slug: string, baseCurrency: string): Promise<Restaurant | null> {
  if (!flags.supabase) return null;
  const admin = await getSupabaseAdmin();
  const { data, error } = await admin!.from("restaurants").insert({
    id: crypto.randomUUID(),
    owner_id: ownerId,
    name,
    slug,
    base_currency: baseCurrency,
    plan: "pro",
    active: true,
    brand: { primaryColor: "#E8552A" },
    tip_presets: [0, 10, 15, 20],
    tax_included: true,
    delivery_fee: 0,
  }).select().single();
  if (error || !data) return null;
  return mapRestaurant(data);
}

export async function getCategories(restaurantId: string): Promise<Category[]> {
  if (flags.supabase) {
    const sb = await getSupabaseServer();
    const { data } = await sb!
      .from("categories").select("*").eq("restaurant_id", restaurantId).order("sort_order");
    return (data ?? []).map(mapCategory);
  }
  return store().categories.filter((c) => c.restaurantId === restaurantId).sort((a, b) => a.order - b.order);
}

export async function getProducts(restaurantId: string): Promise<Product[]> {
  if (flags.supabase) {
    const sb = await getSupabaseServer();
    const { data } = await sb!
      .from("products").select("*").eq("restaurant_id", restaurantId).order("sort_order");
    return (data ?? []).map(mapProduct);
  }
  return store().products
    .filter((p) => p.restaurantId === restaurantId)
    .sort((a, b) => a.order - b.order);
}

export async function getSubscription(restaurantId: string): Promise<Subscription> {
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    const client = admin ?? await getSupabaseServer();
    const { data } = await client!
      .from("subscriptions").select("*").eq("restaurant_id", restaurantId).maybeSingle();
    if (data) {
      return {
        restaurantId: data.restaurant_id, plan: data.plan, period: data.period,
        status: data.status, trialStart: data.trial_start, trialEnd: data.trial_end,
        nextBilling: data.next_billing, adminNotes: data.admin_notes ?? undefined,
      };
    }
  }
  return DEMO_SUBSCRIPTION;
}

export async function getStaff(restaurantId: string): Promise<StaffUser[]> {
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const { data } = await admin.from("staff")
        .select("id,restaurant_id,name,email,role,permissions")
        .eq("restaurant_id", restaurantId).order("created_at", { ascending: true });
      if (data) return data.map((s: { id: string; restaurant_id: string; name: string; email: string; role: string; permissions: string[] | null }) =>
        ({ id: s.id, restaurantId: s.restaurant_id, name: s.name, email: s.email, role: s.role as StaffUser["role"], permissions: s.permissions ?? [] }));
    }
  }
  return DEMO_STAFF.filter((s) => s.restaurantId === restaurantId);
}

export async function createStaff(
  restaurantId: string, input: { name: string; email: string; password: string; role: StaffUser["role"]; permissions: string[] }
): Promise<StaffUser | null> {
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const { data, error } = await admin.from("staff")
        .insert({ restaurant_id: restaurantId, name: input.name, email: input.email.toLowerCase(), password: input.password, role: input.role, permissions: input.permissions })
        .select("id,restaurant_id,name,email,role,permissions").maybeSingle();
      if (error || !data) return null;
      return { id: data.id, restaurantId: data.restaurant_id, name: data.name, email: data.email, role: data.role as StaffUser["role"], permissions: data.permissions ?? [] };
    }
  }
  const s: StaffUser = { id: genId("st"), restaurantId, name: input.name, email: input.email, role: input.role, permissions: input.permissions };
  return s;
}

/** Update the permissions (and derived role) of an existing staff member. */
export async function updateStaffPermissions(
  id: string, permissions: string[], role: StaffUser["role"], restaurantId?: string
): Promise<void> {
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      let q = admin.from("staff").update({ permissions, role }).eq("id", id);
      if (restaurantId) q = q.eq("restaurant_id", restaurantId);
      await q;
    }
  }
}

export async function deleteStaff(id: string, restaurantId?: string): Promise<void> {
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      let q = admin.from("staff").delete().eq("id", id);
      if (restaurantId) q = q.eq("restaurant_id", restaurantId);
      await q;
    }
  }
}

/** For login: returns the staff row with password + the restaurant's slug. */
export async function getStaffByEmail(email: string): Promise<
  { id: string; name: string; email: string; role: StaffUser["role"]; permissions: string[]; restaurantId: string; restaurantSlug: string | null; password: string } | null
> {
  if (!flags.supabase) return null;
  const admin = getSupabaseAdmin();
  if (!admin) return null;
  const { data } = await admin.from("staff").select("*").eq("email", email.toLowerCase()).maybeSingle();
  if (!data) return null;
  const { data: rest } = await admin.from("restaurants").select("slug").eq("id", data.restaurant_id).maybeSingle();
  return {
    id: data.id, name: data.name, email: data.email, role: data.role as StaffUser["role"],
    permissions: data.permissions ?? [],
    restaurantId: data.restaurant_id, restaurantSlug: rest?.slug ?? null, password: data.password,
  };
}

export async function getTables(restaurantId: string): Promise<Table[]> {
  const natSort = (a: { label: string }, b: { label: string }) =>
    a.label.localeCompare(b.label, "es", { numeric: true, sensitivity: "base" });
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const { data } = await admin
        .from("tables").select("id,label,code,room,shape,capacity,pos_x,pos_y").eq("restaurant_id", restaurantId);
      if (data) {
        return (data as Array<Record<string, unknown>>).map((t) => ({
          id: t.id as string,
          restaurantId,
          label: t.label as string,
          code: t.code as string,
          room: (t.room as string) ?? "Principal",
          shape: ((t.shape as string) ?? "square") as import("./types").TableShape,
          capacity: (t.capacity as number) ?? 4,
          posX: (t.pos_x as number) ?? 0,
          posY: (t.pos_y as number) ?? 0,
        })).sort(natSort);
      }
    }
  }
  return store().tables
    .filter((t) => t.restaurantId === restaurantId)
    .map((t) => ({ ...t, room: t.room ?? "Principal", shape: t.shape ?? "square", capacity: t.capacity ?? 4, posX: t.posX ?? 0, posY: t.posY ?? 0 }))
    .sort(natSort);
}

export async function createTable(
  restaurantId: string,
  label: string,
  opts?: { room?: string; shape?: import("./types").TableShape; capacity?: number; posX?: number; posY?: number },
): Promise<Table> {
  const code = genId("T");
  const table: Table = {
    id: genId("t"), restaurantId, label, code,
    room: opts?.room ?? "Principal",
    shape: opts?.shape ?? "square",
    capacity: opts?.capacity ?? 4,
    posX: opts?.posX ?? 0,
    posY: opts?.posY ?? 0,
  };
  store().tables.push(table);
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const { data } = await admin
        .from("tables")
        .insert({ restaurant_id: restaurantId, label, code, room: table.room, shape: table.shape, capacity: table.capacity, pos_x: table.posX, pos_y: table.posY })
        .select("id").maybeSingle();
      if (data?.id) table.id = data.id;
    }
  }
  return table;
}

export async function updateTable(
  id: string,
  patch: Partial<{ label: string; room: string; shape: import("./types").TableShape; capacity: number; posX: number; posY: number }>,
): Promise<void> {
  const t = store().tables.find((x) => x.id === id);
  if (t) Object.assign(t, patch);
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const dbPatch: Record<string, unknown> = {};
      if (patch.label !== undefined) dbPatch.label = patch.label;
      if (patch.room !== undefined) dbPatch.room = patch.room;
      if (patch.shape !== undefined) dbPatch.shape = patch.shape;
      if (patch.capacity !== undefined) dbPatch.capacity = patch.capacity;
      if (patch.posX !== undefined) dbPatch.pos_x = patch.posX;
      if (patch.posY !== undefined) dbPatch.pos_y = patch.posY;
      await admin.from("tables").update(dbPatch).eq("id", id);
    }
  }
}

export async function deleteTable(id: string): Promise<void> {
  const s = store();
  s.tables = s.tables.filter((t) => t.id !== id);
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) await admin.from("tables").delete().eq("id", id);
  }
}

// --- Shared table sessions --------------------------------------------------

/* eslint-disable @typescript-eslint/no-explicit-any */
function mapTableSession(s: any): TableSession {
  return {
    id: s.id, restaurantId: s.restaurant_id, mesa: s.mesa,
    partySize: s.party_size ?? 1, status: s.status ?? "open",
    participants: s.participants ?? [], orderId: s.order_id ?? undefined,
    orderIds: s.order_ids ?? [], history: s.history ?? [],
    paidEaters: s.paid_eaters ?? [],
    arrivalTime: s.arrival_time ?? undefined,
    createdAt: s.created_at ?? new Date().toISOString(),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

async function persistSession(s: TableSession): Promise<void> {
  if (!flags.supabase) return;
  const admin = getSupabaseAdmin();
  if (!admin) return;
  await admin.from("table_sessions")
    .update({
      party_size: s.partySize, status: s.status, participants: s.participants,
      order_id: s.orderId ?? null, order_ids: s.orderIds, history: s.history,
    })
    .eq("id", s.id);
}

export async function getTableSessionById(id: string): Promise<TableSession | null> {
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const { data } = await admin.from("table_sessions").select("*").eq("id", id).maybeSingle();
      return data ? mapTableSession(data) : null;
    }
  }
  return store().tableSessions.find((s) => s.id === id) ?? null;
}

/** The active (not closed) session for a given table, if any. */
export async function getOpenTableSession(restaurantId: string, mesa: string): Promise<TableSession | null> {
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const { data } = await admin.from("table_sessions").select("*")
        .eq("restaurant_id", restaurantId).eq("mesa", mesa).neq("status", "closed")
        .order("created_at", { ascending: false }).limit(1).maybeSingle();
      return data ? mapTableSession(data) : null;
    }
  }
  return store().tableSessions
    .filter((s) => s.restaurantId === restaurantId && s.mesa === mesa && s.status !== "closed")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
}

export async function createTableSession(
  restaurantId: string, mesa: string, partySize: number, participant: TableParticipant
): Promise<TableSession> {
  const session: TableSession = {
    id: genId("ts"), restaurantId, mesa,
    partySize: Math.max(1, partySize), status: "open",
    participants: [participant], orderIds: [], history: [], paidEaters: [],
    createdAt: new Date().toISOString(),
  };
  store().tableSessions.push(session);
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const { data } = await admin.from("table_sessions").insert({
        restaurant_id: restaurantId, mesa, party_size: session.partySize,
        status: "open", participants: session.participants,
      }).select("id").maybeSingle();
      if (data?.id) session.id = data.id;
    }
  }
  return session;
}

/**
 * "Abrir mesa" from a "comer aquí" reservation: create a live table session
 * whose first round is the order's items, and mark the order sent to the kitchen.
 */
export async function openTableFromOrder(
  order: Order, mesaLabel: string, mode: "seat" | "reserve" = "seat"
): Promise<TableSession> {
  const items: TableItem[] = order.items.map((i) => ({
    productId: i.productId, name: i.name, unitPrice: i.unitPrice, qty: i.qty, notes: i.notes,
    forName: order.customerName || undefined,
  }));
  const reserve = mode === "reserve";
  const mesaId = (mesaLabel.match(/\d+/)?.[0]) ?? mesaLabel;
  // Seat now: items go to history (first round → kitchen). Reserve: hold the items
  // on the participant and keep the order pending until they're seated.
  const participant: TableParticipant = {
    id: genId("p"), name: order.customerName || "Reserva",
    items: reserve ? items : [], ready: !reserve, joinedAt: new Date().toISOString(),
  };
  const session: TableSession = {
    id: genId("ts"), restaurantId: order.restaurantId, mesa: mesaId,
    partySize: Math.max(1, order.partySize ?? 1), status: reserve ? "reserved" : "open",
    participants: [participant], orderId: order.id,
    orderIds: reserve ? [] : [order.id], history: reserve ? [] : items, paidEaters: [],
    arrivalTime: reserve ? (order.pickupTime || undefined) : undefined,
    createdAt: new Date().toISOString(),
  };
  store().tableSessions.push(session);
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const { data } = await admin.from("table_sessions").insert({
        restaurant_id: order.restaurantId, mesa: mesaId, party_size: session.partySize,
        status: session.status, participants: session.participants, history: session.history,
        order_id: order.id, order_ids: session.orderIds, arrival_time: session.arrivalTime ?? null,
      }).select("id").maybeSingle();
      if (data?.id) session.id = data.id;
      // Seat → kitchen; Reserve → keep pending, but record the table so the
      // diner's order screen can show "Mesa X" and the invite link.
      await admin.from("orders").update(
        reserve ? { table_label: mesaLabel } : { status: "received", table_label: mesaLabel }
      ).eq("id", order.id);
    }
  }
  const localOrder = store().orders.find((o) => o.id === order.id);
  if (localOrder) { localOrder.tableLabel = mesaLabel; if (!reserve) localOrder.status = "received"; }
  return session;
}

/** Seat a previously reserved table: its held items become the first round (→ kitchen). */
export async function seatReservedSession(sessionId: string): Promise<TableSession | null> {
  const session = await getTableSessionById(sessionId);
  if (!session || session.status !== "reserved") return session;
  // Everyone's held items (reserver + companions who joined the reserved table)
  // become the first round sent to the kitchen.
  const held: TableItem[] = session.participants.flatMap((p) =>
    p.items.map((it) => ({ ...it, forName: it.forName || p.name }))
  );
  session.history = [...(session.history ?? []), ...held];
  session.participants = session.participants.map((p) => ({ ...p, items: [], ready: true }));
  session.status = "open";
  session.arrivalTime = undefined;
  if (session.orderId && !session.orderIds.includes(session.orderId)) session.orderIds = [...session.orderIds, session.orderId];
  const local = store().tableSessions.find((s) => s.id === sessionId);
  if (local) Object.assign(local, session);

  // The reservation order becomes the first-round kitchen order with ALL items.
  const orderItems: OrderItem[] = held.map((it) => ({
    productId: it.productId, name: it.name, qty: it.qty, unitPrice: it.unitPrice,
    notes: [it.forName, it.notes].filter(Boolean).join(" · ") || undefined,
  }));
  const subtotal = orderItems.reduce((s, it) => s + it.qty * it.unitPrice, 0);
  const tableLabel = `Mesa ${session.mesa}`;

  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      await admin.from("table_sessions").update({
        status: "open", participants: session.participants, history: session.history,
        order_ids: session.orderIds, arrival_time: null,
      }).eq("id", sessionId);
      if (session.orderId) {
        await admin.from("orders").update({
          status: "received", table_label: tableLabel,
          items: orderItems, subtotal, total: subtotal,
        }).eq("id", session.orderId);
      }
    }
  }
  if (session.orderId) {
    const o = store().orders.find((x) => x.id === session.orderId);
    if (o) { o.status = "received"; o.tableLabel = tableLabel; o.items = orderItems; o.subtotal = subtotal; o.total = subtotal; }
  }
  return session;
}

export async function joinTableSession(id: string, participant: TableParticipant): Promise<TableSession | null> {
  const session = await getTableSessionById(id);
  // Joinable while the table is open OR reserved (companions can coordinate early).
  if (!session || (session.status !== "open" && session.status !== "reserved")) return session;
  session.participants = [...session.participants, participant];
  const local = store().tableSessions.find((s) => s.id === id);
  if (local) local.participants = session.participants;
  await persistSession(session);
  return session;
}

export async function updateTableParticipant(
  id: string, participantId: string, patch: Partial<Pick<TableParticipant, "items" | "ready" | "name">>
): Promise<TableSession | null> {
  const session = await getTableSessionById(id);
  if (!session) return null;
  session.participants = session.participants.map((p) =>
    p.id === participantId ? { ...p, ...patch } : p
  );
  const local = store().tableSessions.find((s) => s.id === id);
  if (local) local.participants = session.participants;
  await persistSession(session);

  // Auto-send this round once everyone at the table is ready.
  const joined = session.participants.length;
  const readyCount = session.participants.filter((p) => p.ready && p.items.length > 0).length;
  const allReady = session.participants.every((p) => p.ready);
  if (session.status === "open" && joined >= session.partySize && allReady && readyCount > 0) {
    return finalizeTableSession(id);
  }
  return session;
}

/** Active (not closed) sessions for a restaurant — for the admin to see/free tables. */
export async function getActiveTableSessions(restaurantId: string): Promise<TableSession[]> {
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const { data } = await admin.from("table_sessions").select("*")
        .eq("restaurant_id", restaurantId).neq("status", "closed")
        .order("created_at", { ascending: true });
      return (data ?? []).map(mapTableSession);
    }
  }
  return store().tableSessions.filter((s) => s.restaurantId === restaurantId && s.status !== "closed");
}

export async function closeTableSession(id: string): Promise<TableSession | null> {
  const session = await getTableSessionById(id);
  if (!session) return null;
  session.status = "closed";
  const local = store().tableSessions.find((s) => s.id === id);
  if (local) local.status = "closed";
  await persistSession(session);

  // Mark all open orders of this session as delivered
  const orderIds = [...(session.orderIds ?? [])];
  if (session.orderId && !orderIds.includes(session.orderId)) orderIds.push(session.orderId);
  const OPEN: OrderStatus[] = ["pending_confirmation", "received", "preparing", "ready", "dispatched"];
  await Promise.all(
    orderIds.map(async (oid) => {
      const o = store().orders.find((x) => x.id === oid);
      const currentStatus = o?.status ?? "delivered";
      if ((OPEN as string[]).includes(currentStatus)) {
        await updateOrderStatus(oid, "delivered");
      } else if (flags.supabase) {
        // Order may be in Supabase only — fetch and check
        const admin = getSupabaseAdmin();
        if (admin) {
          const { data } = await admin.from("orders").select("status").eq("id", oid).single();
          if (data && (OPEN as string[]).includes(data.status)) {
            await updateOrderStatus(oid, "delivered");
          }
        }
      }
    })
  );

  return session;
}

/** Send the current round for everyone who is ready, then reset for a next round. */
export async function finalizeTableSession(id: string): Promise<TableSession | null> {
  const session = await getTableSessionById(id);
  if (!session || session.status === "closed") return session;

  const items: OrderItem[] = [];
  const roundHistory: TableParticipant["items"] = [];
  for (const p of session.participants) {
    if (!p.ready) continue;
    for (const it of p.items) {
      const eater = (it.forName && it.forName.trim()) || p.name;
      items.push({
        productId: it.productId,
        name: it.name,
        qty: it.qty,
        unitPrice: it.unitPrice,
        notes: [eater, it.notes].filter(Boolean).join(" · "),
      });
      // Store history with forName = the eater so the bill splits stay stable.
      roundHistory.push({ ...it, forName: eater });
    }
  }
  if (items.length === 0) return session;

  const round = (session.orderIds?.length ?? 0) + 1;
  const restaurant = (await getRestaurants()).find((r) => r.id === session.restaurantId);
  const subtotal = items.reduce((s, i) => s + i.qty * i.unitPrice, 0);
  const order: Order = {
    id: `o_${Date.now().toString(36)}`,
    restaurantId: session.restaurantId,
    type: "dine_in",
    status: "received",
    items,
    subtotal,
    tip: 0,
    deliveryFee: 0,
    total: subtotal,
    currency: restaurant?.baseCurrency ?? "MXN",
    tableLabel: `Mesa ${session.mesa}${round > 1 ? ` · Ronda ${round}` : ""}`,
    customerName: `${session.partySize} ${session.partySize === 1 ? "persona" : "personas"}`,
    paymentMethod: "cash",
    paymentStatus: "pending",
    processor: "manual",
    createdAt: new Date().toISOString(),
  };
  await createOrder(order);
  await logEvent({ restaurantId: session.restaurantId, type: "order", payload: { total: subtotal, type: "dine_in", shared: true, round } });

  // Accumulate history, record the order, and reset participants for the next round.
  session.history = [...(session.history ?? []), ...roundHistory];
  session.orderIds = [...(session.orderIds ?? []), order.id];
  session.orderId = order.id;
  session.participants = session.participants.map((p) => ({ ...p, items: [], ready: false }));
  session.status = "open";

  const local = store().tableSessions.find((s) => s.id === id);
  if (local) {
    local.history = session.history;
    local.orderIds = session.orderIds;
    local.orderId = session.orderId;
    local.participants = session.participants;
    local.status = "open";
  }
  await persistSession(session);
  return session;
}

export async function updateSubscription(
  restaurantId: string,
  patch: Partial<Subscription>
): Promise<{ error?: string }> {
  // Keep the restaurant's plan in sync too (gates features across the app).
  if (patch.plan) {
    const r = store().restaurants.find((x) => x.id === restaurantId);
    if (r) r.plan = patch.plan;
  }
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (!admin) return { error: "No Supabase admin client (missing service key)" };
    const row: Record<string, unknown> = { restaurant_id: restaurantId };
    if (patch.plan !== undefined) row.plan = patch.plan;
    if (patch.period !== undefined) row.period = patch.period;
    if (patch.status !== undefined) row.status = patch.status;
    if (patch.nextBilling !== undefined) row.next_billing = patch.nextBilling;
    // upsert: creates the row if it doesn't exist (DB defaults fill plan/period)
    const { error: subErr } = await admin.from("subscriptions").upsert(row, { onConflict: "restaurant_id" });
    if (subErr) {
      console.error("[updateSubscription] error:", subErr.message, { restaurantId, row });
      return { error: subErr.message };
    }
    if (patch.plan !== undefined) {
      await admin.from("restaurants").update({ plan: patch.plan }).eq("id", restaurantId);
    }
  }
  return {};
}

// --- Orders -----------------------------------------------------------------

export async function getOrders(restaurantId: string): Promise<Order[]> {
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const { data } = await admin
        .from("orders").select("*").eq("restaurant_id", restaurantId)
        .order("created_at", { ascending: false });
      /* eslint-disable @typescript-eslint/no-explicit-any */
      return (data ?? []).map((o: any) => ({
        id: o.id, restaurantId: o.restaurant_id, type: o.type, status: o.status,
        items: o.items, subtotal: Number(o.subtotal), tip: Number(o.tip),
        deliveryFee: Number(o.delivery_fee), total: Number(o.total), currency: o.currency,
        tableLabel: o.table_label, pickupTime: o.pickup_time, partySize: o.party_size ?? undefined,
        deliveryAddress: o.delivery_address,
        deliveryMapsUrl: o.delivery_maps_url ?? undefined,
        customerName: o.customer_name, customerPhone: o.customer_phone,
        loyaltyRedeemed: o.loyalty_redeemed ?? false,
        loyaltyDiscount: o.loyalty_discount ? Number(o.loyalty_discount) : undefined,
        loyaltyCustomerId: o.loyalty_customer_id ?? undefined,
        loyaltyRewardDescription: o.loyalty_reward_description ?? undefined,
        paymentMethod: o.payment_method, paymentStatus: o.payment_status,
        processor: o.processor, cancelReason: o.cancel_reason ?? undefined,
        etaNote: o.eta_note ?? undefined,
        pendingAdditions: o.pending_additions ?? undefined,
        createdAt: o.created_at,
      }));
      /* eslint-enable @typescript-eslint/no-explicit-any */
    }
  }
  return store().orders
    .filter((o) => o.restaurantId === restaurantId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getOrder(id: string): Promise<Order | null> {
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const { data: o } = await admin.from("orders").select("*").eq("id", id).maybeSingle();
      /* eslint-disable @typescript-eslint/no-explicit-any */
      if (o) {
        const r = o as any;
        return {
          id: r.id, restaurantId: r.restaurant_id, type: r.type, status: r.status,
          items: r.items, subtotal: Number(r.subtotal), tip: Number(r.tip),
          deliveryFee: Number(r.delivery_fee), total: Number(r.total), currency: r.currency,
          tableLabel: r.table_label, pickupTime: r.pickup_time, partySize: r.party_size ?? undefined,
          deliveryAddress: r.delivery_address, deliveryMapsUrl: r.delivery_maps_url ?? undefined,
          customerName: r.customer_name, customerPhone: r.customer_phone,
          loyaltyRedeemed: r.loyalty_redeemed ?? false,
          loyaltyDiscount: r.loyalty_discount ? Number(r.loyalty_discount) : undefined,
          loyaltyCustomerId: r.loyalty_customer_id ?? undefined,
          loyaltyRewardDescription: r.loyalty_reward_description ?? undefined,
          paymentMethod: r.payment_method, paymentStatus: r.payment_status,
          processor: r.processor, cancelReason: r.cancel_reason ?? undefined,
          etaNote: r.eta_note ?? undefined,
          pendingAdditions: r.pending_additions ?? undefined,
          createdAt: r.created_at,
        };
      }
      /* eslint-enable @typescript-eslint/no-explicit-any */
    }
  }
  return store().orders.find((o) => o.id === id) ?? null;
}

export async function createOrder(order: Order): Promise<Order> {
  store().orders.unshift(order);
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      await admin.from("orders").insert({
        id: order.id, restaurant_id: order.restaurantId, type: order.type, status: order.status,
        items: order.items, subtotal: order.subtotal, tip: order.tip, delivery_fee: order.deliveryFee,
        total: order.total, currency: order.currency, table_label: order.tableLabel,
        pickup_time: order.pickupTime, party_size: order.partySize,
        delivery_address: order.deliveryAddress,
        delivery_maps_url: order.deliveryMapsUrl,
        customer_name: order.customerName, customer_phone: order.customerPhone,
        loyalty_redeemed: order.loyaltyRedeemed ?? false,
        loyalty_discount: order.loyaltyDiscount ?? 0,
        loyalty_customer_id: order.loyaltyCustomerId ?? null,
        loyalty_reward_description: order.loyaltyRewardDescription ?? null,
        payment_method: order.paymentMethod, payment_status: order.paymentStatus,
        processor: order.processor, created_at: order.createdAt,
      });
    }
  }
  return order;
}

export async function updateOrderStatus(id: string, status: OrderStatus, reason?: string, etaNote?: string): Promise<void> {
  const o = store().orders.find((x) => x.id === id);
  if (o) {
    o.status = status;
    if (status === "canceled" && reason) o.cancelReason = reason;
    if (etaNote !== undefined) o.etaNote = etaNote;
  }
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const statusPatch: Record<string, unknown> = { status };
      if (status === "canceled" && reason) statusPatch.cancel_reason = reason;
      await admin.from("orders").update(statusPatch).eq("id", id);
      if (etaNote) {
        await admin.from("orders").update({ eta_note: etaNote }).eq("id", id);
      }
    }
  }

  // Auto-award loyalty stamp when order is delivered (delivery/pickup only — dine-in handled by Caja)
  if (status === "delivered") {
    try {
      let order = o;
      if (!order && flags.supabase) {
        const db = getSupabaseAdmin();
        if (db) {
          const { data } = await db.from("orders").select("customer_phone,customer_name,restaurant_id,total,type,id,loyalty_redeemed,loyalty_customer_id").eq("id", id).single();
          if (data) order = {
            customerPhone: data.customer_phone, customerName: data.customer_name,
            restaurantId: data.restaurant_id, total: data.total, type: data.type, id: data.id,
            loyaltyRedeemed: data.loyalty_redeemed, loyaltyCustomerId: data.loyalty_customer_id,
          } as Order;
        }
      }
      if (order?.customerPhone && (order.type === "delivery" || order.type === "pickup")) {
        const { awardStamp, redeemReward } = await import("./loyalty");
        // Stamp award for the current order
        await awardStamp({ restaurantId: order.restaurantId, phone: order.customerPhone, name: order.customerName, orderId: order.id, orderTotal: order.total });
        // Auto-redeem reward if the customer applied it at checkout
        if (order.loyaltyRedeemed && order.loyaltyCustomerId) {
          await redeemReward({ customerId: order.loyaltyCustomerId, restaurantId: order.restaurantId });
        }
      }
    } catch { /* loyalty errors never block order updates */ }
  }
}

export async function deleteOrder(id: string): Promise<void> {
  const s = store();
  s.orders = s.orders.filter((o) => o.id !== id);
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) await admin.from("orders").delete().eq("id", id);
  }
}

export async function updatePaymentStatus(id: string, paymentStatus: Order["paymentStatus"]): Promise<void> {
  const o = store().orders.find((x) => x.id === id);
  if (o) o.paymentStatus = paymentStatus;
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) await admin.from("orders").update({ payment_status: paymentStatus }).eq("id", id);
  }
}

// Receives the already-merged full items array so it works in serverless
// environments where the in-memory store is always empty.
export async function updateOrderItems(
  id: string,
  mergedItems: Order["items"],
  subtotal: number,
  tip: number,
  total: number,
): Promise<void> {
  const o = store().orders.find((x) => x.id === id);
  if (o) {
    o.items = mergedItems;
    o.subtotal = subtotal;
    o.tip = tip;
    o.total = total;
  }
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      await admin.from("orders").update({ items: mergedItems, subtotal, tip, total }).eq("id", id);
    }
  }
}

export async function savePendingAdditions(id: string, items: Order["items"]): Promise<void> {
  const o = store().orders.find((x) => x.id === id);
  if (o) o.pendingAdditions = items;
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      await admin.from("orders").update({ pending_additions: items }).eq("id", id);
    }
  }
}

export async function acceptOrderAdditions(id: string, newEtaNote?: string): Promise<void> {
  const order = await getOrder(id);
  if (!order || !order.pendingAdditions?.length) return;
  const mergedItems = [...order.items];
  for (const ni of order.pendingAdditions) {
    const existing = mergedItems.find(
      (i) => i.productId === ni.productId && (i.notes ?? "") === (ni.notes ?? ""),
    );
    if (existing) existing.qty += ni.qty;
    else mergedItems.push(ni);
  }
  const subtotal = mergedItems.reduce((s, i) => s + i.qty * i.unitPrice, 0);
  const tipRate = order.subtotal > 0 ? order.tip / order.subtotal : 0;
  const tip = Math.round(subtotal * tipRate);
  const total = subtotal + tip + order.deliveryFee;
  const o = store().orders.find((x) => x.id === id);
  if (o) {
    o.items = mergedItems; o.subtotal = subtotal; o.tip = tip; o.total = total;
    o.pendingAdditions = undefined;
    if (newEtaNote) o.etaNote = newEtaNote;
  }
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const patch: Record<string, unknown> = { items: mergedItems, subtotal, tip, total, pending_additions: null };
      if (newEtaNote) patch.eta_note = newEtaNote;
      await admin.from("orders").update(patch).eq("id", id);
    }
  }
}

export async function toggleProductAvailable(id: string, available: boolean, restaurantId?: string): Promise<void> {
  const p = store().products.find((x) => x.id === id);
  if (p) p.available = available;
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      let q = admin.from("products").update({ available }).eq("id", id);
      if (restaurantId) q = q.eq("restaurant_id", restaurantId);
      await q;
    }
  }
}

// --- Analytics --------------------------------------------------------------

export async function logEvent(ev: Omit<AnalyticsEvent, "id" | "createdAt">): Promise<void> {
  const full: AnalyticsEvent = {
    ...ev, id: `ev_${Math.random().toString(36).slice(2)}`, createdAt: new Date().toISOString(),
  };
  store().analytics.push(full);
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      await admin.from("analytics_events").insert({
        restaurant_id: ev.restaurantId, type: ev.type, product_id: ev.productId, payload: ev.payload,
      });
    }
  }
}

export async function getAnalytics(restaurantId: string): Promise<AnalyticsEvent[]> {
  return store().analytics.filter((e) => e.restaurantId === restaurantId);
}

// --- Categories CRUD --------------------------------------------------------

export async function createCategory(restaurantId: string, name: I18nText): Promise<Category> {
  const existing = store().categories.filter((c) => c.restaurantId === restaurantId);
  const cat: Category = { id: genId("c"), restaurantId, name, order: existing.length + 1 };
  store().categories.push(cat);
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const { data } = await admin.from("categories")
        .insert({ restaurant_id: restaurantId, name, sort_order: cat.order })
        .select("id").maybeSingle();
      if (data?.id) cat.id = data.id;
    }
  }
  return cat;
}

export async function updateCategory(id: string, patch: Partial<Pick<Category, "name" | "order" | "visible" | "schedule" | "layout" | "skipKitchen">>, restaurantId?: string): Promise<void> {
  const c = store().categories.find((x) => x.id === id);
  if (c) {
    if (patch.name !== undefined) c.name = patch.name;
    if (patch.order !== undefined) c.order = patch.order;
    if (patch.visible !== undefined) c.visible = patch.visible;
    if (patch.schedule !== undefined) c.schedule = patch.schedule;
    if (patch.layout !== undefined) c.layout = patch.layout;
    if (patch.skipKitchen !== undefined) c.skipKitchen = patch.skipKitchen;
  }
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const row: Record<string, unknown> = {};
      if (patch.name) row.name = patch.name;
      if (patch.order !== undefined) row.sort_order = patch.order;
      if (patch.visible !== undefined) row.visible = patch.visible;
      if (patch.schedule !== undefined) row.schedule = patch.schedule;
      if (patch.layout !== undefined) row.layout = patch.layout;
      if (patch.skipKitchen !== undefined) row.skip_kitchen = patch.skipKitchen;
      let q = admin.from("categories").update(row).eq("id", id);
      if (restaurantId) q = q.eq("restaurant_id", restaurantId);
      await q;
    }
  }
}

/** Persist a new ordering (array of ids in display order). */
export async function reorderCategories(ids: string[], restaurantId?: string): Promise<void> {
  ids.forEach((id, i) => {
    const c = store().categories.find((x) => x.id === id);
    if (c) c.order = i + 1;
  });
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) await Promise.all(ids.map((id, i) => {
      let q = admin.from("categories").update({ sort_order: i + 1 }).eq("id", id);
      if (restaurantId) q = q.eq("restaurant_id", restaurantId);
      return q;
    }));
  }
}

export async function reorderProducts(ids: string[], restaurantId?: string): Promise<void> {
  ids.forEach((id, i) => {
    const p = store().products.find((x) => x.id === id);
    if (p) p.order = i + 1;
  });
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) await Promise.all(ids.map((id, i) => {
      let q = admin.from("products").update({ sort_order: i + 1 }).eq("id", id);
      if (restaurantId) q = q.eq("restaurant_id", restaurantId);
      return q;
    }));
  }
}

export async function deleteCategory(id: string, restaurantId?: string): Promise<void> {
  const s = store();
  s.categories = s.categories.filter((c) => c.id !== id);
  s.products = s.products.filter((p) => p.categoryId !== id);
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      let q = admin.from("categories").delete().eq("id", id);
      if (restaurantId) q = q.eq("restaurant_id", restaurantId);
      await q;
    }
  }
}

// --- Products CRUD ----------------------------------------------------------

function productToRow(p: Product) {
  return {
    restaurant_id: p.restaurantId, category_id: p.categoryId, name: p.name,
    description: p.description, ingredients: p.ingredients, price: p.price,
    image_url: p.imageUrl, video_url: p.videoUrl, allergens: p.allergens,
    diet_tags: p.dietTags, badges: p.badges, spice_level: p.spiceLevel,
    available: p.available, visible: p.visible ?? true, sort_order: p.order,
    upsells: p.upsells ?? [], modifier_groups: p.modifierGroups ?? [],
    suggest_at_checkout: p.suggestAtCheckout ?? false,
    inventory_item_id: p.inventoryItemId ?? null,
    inventory_qty: p.inventoryQty ?? 1,
  };
}

export async function createProduct(
  input: Omit<Product, "id" | "order"> & { order?: number }
): Promise<Product> {
  const siblings = store().products.filter((p) => p.categoryId === input.categoryId);
  const product: Product = { ...input, id: genId("p"), order: input.order ?? siblings.length + 1 };
  store().products.push(product);
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const { data } = await admin.from("products").insert(productToRow(product)).select("id").maybeSingle();
      if (data?.id) product.id = data.id;
    }
  }
  return product;
}

export async function updateProduct(id: string, patch: Partial<Product>, restaurantId?: string): Promise<void> {
  const p = store().products.find((x) => x.id === id);
  if (p) Object.assign(p, patch);
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const row: Record<string, unknown> = {};
      if (patch.categoryId !== undefined) row.category_id = patch.categoryId;
      if (patch.name !== undefined) row.name = patch.name;
      if (patch.description !== undefined) row.description = patch.description;
      if (patch.ingredients !== undefined) row.ingredients = patch.ingredients;
      if (patch.price !== undefined) row.price = patch.price;
      if (patch.imageUrl !== undefined) row.image_url = patch.imageUrl;
      if (patch.videoUrl !== undefined) row.video_url = patch.videoUrl;
      if (patch.allergens !== undefined) row.allergens = patch.allergens;
      if (patch.dietTags !== undefined) row.diet_tags = patch.dietTags;
      if (patch.badges !== undefined) row.badges = patch.badges;
      if (patch.spiceLevel !== undefined) row.spice_level = patch.spiceLevel;
      if (patch.available !== undefined) row.available = patch.available;
      if (patch.visible !== undefined) row.visible = patch.visible;
      if (patch.upsells !== undefined) row.upsells = patch.upsells;
      if (patch.modifierGroups !== undefined) row.modifier_groups = patch.modifierGroups;
      if (patch.suggestAtCheckout !== undefined) row.suggest_at_checkout = patch.suggestAtCheckout;
      if (patch.inventoryItemId !== undefined) row.inventory_item_id = patch.inventoryItemId;
      if (patch.inventoryQty !== undefined) row.inventory_qty = patch.inventoryQty;
      if (patch.order !== undefined) row.sort_order = patch.order;
      if (Object.keys(row).length) {
        let q = admin.from("products").update(row).eq("id", id);
        if (restaurantId) q = q.eq("restaurant_id", restaurantId);
        await q;
      }
    }
  }
}

export async function deleteProduct(id: string, restaurantId?: string): Promise<void> {
  const s = store();
  s.products = s.products.filter((p) => p.id !== id);
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      let q = admin.from("products").delete().eq("id", id);
      if (restaurantId) q = q.eq("restaurant_id", restaurantId);
      await q;
    }
  }
}

// --- Restaurant / brand -----------------------------------------------------

export async function updateRestaurant(
  id: string,
  patch: Partial<Omit<Restaurant, "id">> & { brand?: Brand; mpAccessToken?: string; stripeSecretKey?: string }
): Promise<void> {
  const r = store().restaurants.find((x) => x.id === id);
  if (r) { const { mpAccessToken, stripeSecretKey, ...rest } = patch; Object.assign(r, rest); if (mpAccessToken) r.mpConfigured = true; if (stripeSecretKey) r.stripeConfigured = true; }
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const row: Record<string, unknown> = {};
      // Server-only secret: write the raw token, but trim; empty string clears it.
      if (patch.mpAccessToken !== undefined) row.mp_access_token = patch.mpAccessToken.trim() || null;
      if (patch.stripeSecretKey !== undefined) row.stripe_secret_key = patch.stripeSecretKey.trim() || null;
      if (patch.name !== undefined) row.name = patch.name;
      if (patch.brand !== undefined) row.brand = patch.brand;
      if (patch.baseCurrency !== undefined) row.base_currency = patch.baseCurrency;
      if (patch.address !== undefined) row.address = patch.address;
      if (patch.phone !== undefined) row.phone = patch.phone;
      if (patch.hours !== undefined) row.hours = patch.hours;
      if (patch.socials !== undefined) row.socials = patch.socials;
      if (patch.tipPresets !== undefined) row.tip_presets = patch.tipPresets;
      if (patch.taxIncluded !== undefined) row.tax_included = patch.taxIncluded;
      if (patch.deliveryFee !== undefined) row.delivery_fee = patch.deliveryFee;
      if (patch.deliveryEtaMin !== undefined) row.delivery_eta_min = patch.deliveryEtaMin;
      await admin.from("restaurants").update(row).eq("id", id);
    }
  }
}

/** Server-only: the restaurant's Mercado Pago access token (never sent to clients). */
export async function getRestaurantMpToken(id: string): Promise<string | null> {
  if (!flags.supabase) return null;
  const admin = getSupabaseAdmin();
  if (!admin) return null;
  const { data } = await admin.from("restaurants").select("mp_access_token").eq("id", id).maybeSingle();
  return (data?.mp_access_token as string | null) || null;
}

/** Server-only: the restaurant's Stripe secret key (never sent to clients). */
export async function getRestaurantStripeKey(id: string): Promise<string | null> {
  if (!flags.supabase) return null;
  const admin = getSupabaseAdmin();
  if (!admin) return null;
  const { data } = await admin.from("restaurants").select("stripe_secret_key").eq("id", id).maybeSingle();
  return (data?.stripe_secret_key as string | null) || null;
}

export { DEMO_TABLES };
