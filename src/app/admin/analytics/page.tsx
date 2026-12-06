import { requireAccess } from "@/lib/admin-auth";
import { getRestaurants, getOrders, getAnalytics } from "@/lib/data";
import { formatMoney } from "@/lib/currency";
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

  const chatCount = events.filter((e) => e.type === "chat").length;
  const revenue = orders.reduce((s, o) => s + o.total, 0);
  const avg = orders.length ? Math.round(revenue / orders.length) : 0;

  const lite = orders.map((o) => ({
    createdAt: o.createdAt,
    total: o.total,
    type: o.type,
    paymentMethod: o.paymentMethod,
    items: o.items.map((i) => ({ name: i.name, qty: i.qty })),
  }));

  return (
    <AdminShell role={session.role} permissions={session.permissions} name={session.name} restaurantName={r.name} slug={r.slug} active="/admin/analytics">
      <h1 className="mb-4 text-2xl font-bold">Analítica</h1>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat icon="💰" label="Ingresos (total)" value={formatMoney(revenue, r.baseCurrency)} />
        <Stat icon="🎯" label="Ticket prom." value={formatMoney(avg, r.baseCurrency)} />
        <Stat icon="🧾" label="Pedidos (total)" value={String(orders.length)} />
        <Stat icon="🤖" label="Consultas IA" value={String(chatCount)} />
      </div>

      <AnalyticsDashboard orders={lite} currency={r.baseCurrency} />
    </AdminShell>
  );
}

function Stat({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <div className="text-xl">{icon}</div>
      <div className="mt-1 text-xl font-black">{value}</div>
      <div className="text-xs text-neutral-500">{label}</div>
    </div>
  );
}
