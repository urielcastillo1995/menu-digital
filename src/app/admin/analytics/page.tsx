import { requireAccess } from "@/lib/admin-auth";
import { getRestaurants, getOrders, getAnalytics } from "@/lib/data";
import AdminShell from "@/components/admin/AdminShell";
import AnalyticsDashboard from "@/components/admin/AnalyticsDashboard";

export default async function AnalyticsPage() {
  const session = await requireAccess("analytics");
  const restaurants = await getRestaurants();
  const r = restaurants.find((x) => x.id === session.restaurantId) ?? restaurants[0];
  const [orders, events] = await Promise.all([
    getOrders(r.id),
    getAnalytics(r.id),
  ]);

  const lite = orders.map((o) => ({
    createdAt: o.createdAt,
    total: o.total,
    type: o.type,
    paymentMethod: o.paymentMethod,
    items: o.items.map((i) => ({ name: i.name, qty: i.qty })),
  }));

  const chatEvents = events
    .filter((e) => e.type === "chat")
    .map((e) => ({ createdAt: e.createdAt }));

  return (
    <AdminShell role={session.role} permissions={session.permissions} name={session.name} restaurantName={r.name} slug={r.slug} active="/admin/analytics">
      <h1 className="mb-4 text-2xl font-bold">Analítica</h1>
      <AnalyticsDashboard orders={lite} chatEvents={chatEvents} currency={r.baseCurrency} />
    </AdminShell>
  );
}
