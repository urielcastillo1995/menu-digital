import { requireAccess } from "@/lib/admin-auth";
import { getRestaurantBySlug, getRestaurants, getOrders, getProducts, getSubscription } from "@/lib/data";
import { PLANS } from "@/lib/plans";
import { formatMoney } from "@/lib/currency";
import AdminShell from "@/components/admin/AdminShell";
import CurrencyQuickPicker from "@/components/admin/CurrencyQuickPicker";
import Link from "next/link";

export default async function AdminDashboard() {
  const session = await requireAccess("summary");
  const restaurants = await getRestaurants();
  const restaurant =
    restaurants.find((r) => r.id === session.restaurantId) ?? restaurants[0];

  const [orders, products, subscription] = await Promise.all([
    getOrders(restaurant.id),
    getProducts(restaurant.id),
    getSubscription(restaurant.id),
  ]);

  const revenue = orders.reduce((s, o) => s + o.total, 0);
  const avgTicket = orders.length ? revenue / orders.length : 0;
  const activeOrders = orders.filter((o) => o.status === "received" || o.status === "preparing").length;
  const soldOut = products.filter((p) => !p.available).length;
  const plan = PLANS[subscription.plan as keyof typeof PLANS] ?? PLANS["pro"];

  const kpis = [
    { label: "Pedidos", value: orders.length, icon: "🧾" },
    { label: "Ingresos", value: formatMoney(revenue, restaurant.baseCurrency), icon: "💰" },
    { label: "Ticket prom.", value: formatMoney(Math.round(avgTicket), restaurant.baseCurrency), icon: "🎯" },
    { label: "Pedidos activos", value: activeOrders, icon: "🔥" },
  ];

  return (
    <AdminShell role={session.role} permissions={session.permissions} name={session.name} restaurantName={restaurant.name} slug={restaurant.slug} active="/admin">
      <h1 className="mb-1 text-2xl font-bold">Hola, {session.name} 👋</h1>
      <p className="mb-5 text-sm text-neutral-500">
        Plan <strong>{plan.name}</strong> · {subscription.status === "trialing" ? "En prueba" : "Activo"}
      </p>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="text-xl">{k.icon}</div>
            <div className="mt-1 text-2xl font-black">{k.value}</div>
            <div className="text-xs text-neutral-500">{k.label}</div>
          </div>
        ))}
      </div>

      {session.role === "RESTAURANT_ADMIN" && (
        <div className="mt-4">
          <CurrencyQuickPicker current={restaurant.baseCurrency} />
        </div>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Pedidos recientes</h2>
            <Link href="/admin/orders" className="text-xs text-[#E8552A]">Ver todos →</Link>
          </div>
          <ul className="mt-3 space-y-2">
            {orders.slice(0, 5).map((o) => (
              <li key={o.id} className="flex items-center justify-between text-sm">
                <span>#{o.id.replace("o_", "").slice(-5).toUpperCase()} · {o.type}</span>
                <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs">{o.status}</span>
                <span className="font-semibold">{formatMoney(o.total, o.currency)}</span>
              </li>
            ))}
            {orders.length === 0 && <li className="text-sm text-neutral-400">Sin pedidos aún.</li>}
          </ul>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Estado del menú</h2>
          <ul className="mt-3 space-y-1 text-sm text-neutral-600">
            <li>📦 Productos: <strong>{products.length}</strong>{plan.maxProducts ? ` / ${plan.maxProducts}` : " (ilimitado)"}</li>
            <li>🚫 Agotados: <strong>{soldOut}</strong></li>
            <li>🌐 Idiomas: <strong>{plan.languages}</strong></li>
            <li>🤖 Chatbot: <strong>{plan.chatbot}</strong></li>
          </ul>
          <Link href="/admin/menu" className="mt-3 inline-block text-xs text-[#E8552A]">Gestionar menú →</Link>
        </div>
      </div>
    </AdminShell>
  );
}
