import { requireSession } from "@/lib/admin-auth";
import { getRestaurants, getProducts, getOrders } from "@/lib/data";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { flags } from "@/lib/env";
import { PLANS } from "@/lib/plans";
import { DEMO_SUBSCRIPTION } from "@/lib/seed";
import SuperAdminClient, { type RestaurantRow } from "@/components/super/SuperAdminClient";
import type { Subscription, PlanId, PlanDef } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function SuperAdminPage() {
  await requireSession(["SUPER_ADMIN"]);
  const restaurants = await getRestaurants();

  // Bulk-fetch all subscriptions with admin client (bypasses RLS)
  const admin = flags.supabase ? getSupabaseAdmin() : null;

  // Load plan overrides from platform_config
  let initialPlans: Record<PlanId, PlanDef> = { ...PLANS };
  if (admin) {
    const { data: cfg } = await admin.from("platform_config").select("value").eq("key", "plans").maybeSingle();
    if (cfg?.value) {
      const overrides = cfg.value as Partial<Record<PlanId, PlanDef>>;
      for (const id of Object.keys(overrides) as PlanId[]) {
        if (initialPlans[id]) initialPlans[id] = { ...initialPlans[id], ...overrides[id] };
      }
    }
  }
  const subsMap = new Map<string, Subscription>();
  const createdAtMap = new Map<string, string>();
  if (admin) {
    const [subsRes, datesRes] = await Promise.all([
      admin.from("subscriptions").select("*"),
      admin.from("restaurants").select("id, created_at"),
    ]);
    for (const s of subsRes.data ?? []) {
      subsMap.set(s.restaurant_id, {
        restaurantId: s.restaurant_id, plan: s.plan, period: s.period,
        status: s.status, trialStart: s.trial_start, trialEnd: s.trial_end,
        nextBilling: s.next_billing, adminNotes: s.admin_notes ?? undefined,
      });
    }
    for (const r of datesRes.data ?? []) {
      createdAtMap.set(r.id, r.created_at);
    }
  }

  // Fetch all subscriptions + staff owners in parallel
  const rows: RestaurantRow[] = await Promise.all(
    restaurants.map(async (restaurant) => {
      const [products, orders] = await Promise.all([
        getProducts(restaurant.id),
        getOrders(restaurant.id),
      ]);

      const sub: Subscription = subsMap.get(restaurant.id) ?? { ...DEMO_SUBSCRIPTION, restaurantId: restaurant.id };

      let ownerName: string | undefined;
      let ownerEmail: string | undefined;

      if (admin) {
        const { data } = await admin
          .from("staff")
          .select("name,email")
          .eq("restaurant_id", restaurant.id)
          .eq("role", "RESTAURANT_ADMIN")
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle();
        ownerName = data?.name;
        ownerEmail = data?.email;
      }

      return {
        restaurant,
        sub: sub as RestaurantRow["sub"],
        ownerName,
        ownerEmail,
        productCount: products.length,
        orderCount: orders.length,
        createdAt: createdAtMap.get(restaurant.id),
      };
    })
  );

  // Calculate real MRR / ARR (only active, non-trialing restaurants)
  const mrr = rows.reduce((acc, row) => {
    if (!row.restaurant.active) return acc;
    if (row.sub.status === "trialing") return acc;
    const plan = initialPlans[row.sub.plan as PlanId] ?? initialPlans["pro"];
    if (row.sub.period === "annual") return acc + (plan.priceAnnual ?? 0) / 12;
    return acc + (plan.priceMonthly ?? 0);
  }, 0);

  return <SuperAdminClient rows={rows} mrr={Math.round(mrr)} arr={Math.round(mrr * 12)} initialPlans={initialPlans} />;
}
