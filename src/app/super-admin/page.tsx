import { requireSession } from "@/lib/admin-auth";
import { getRestaurants, getSubscription, getProducts, getOrders } from "@/lib/data";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { flags } from "@/lib/env";
import { PLANS } from "@/lib/plans";
import SuperAdminClient, { type RestaurantRow } from "@/components/super/SuperAdminClient";

export const dynamic = "force-dynamic";

export default async function SuperAdminPage() {
  await requireSession(["SUPER_ADMIN"]);
  const restaurants = await getRestaurants();

  // Fetch all subscriptions + staff owners in parallel
  const rows: RestaurantRow[] = await Promise.all(
    restaurants.map(async (restaurant) => {
      const [sub, products, orders] = await Promise.all([
        getSubscription(restaurant.id),
        getProducts(restaurant.id),
        getOrders(restaurant.id),
      ]);

      let ownerName: string | undefined;
      let ownerEmail: string | undefined;

      if (flags.supabase) {
        const admin = getSupabaseAdmin();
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
      }

      return {
        restaurant,
        sub: sub as RestaurantRow["sub"],
        ownerName,
        ownerEmail,
        productCount: products.length,
        orderCount: orders.length,
      };
    })
  );

  // Calculate real MRR / ARR (only active, non-trialing restaurants)
  const mrr = rows.reduce((acc, row) => {
    if (!row.restaurant.active) return acc;
    if (row.sub.status === "trialing") return acc;
    const plan = PLANS[row.sub.plan];
    if (row.sub.period === "annual") return acc + plan.priceAnnual / 12;
    return acc + plan.priceMonthly;
  }, 0);

  return <SuperAdminClient rows={rows} mrr={Math.round(mrr)} arr={Math.round(mrr * 12)} />;
}
