import Link from "next/link";
import { requireSession } from "@/lib/admin-auth";
import { getRestaurants, getOrders, getSubscription } from "@/lib/data";
import { PLANS, PLAN_LIST } from "@/lib/plans";
import { formatMoney } from "@/lib/currency";

export default async function SuperAdminPage() {
  const session = await requireSession(["SUPER_ADMIN"]);
  const restaurants = await getRestaurants();

  const rows = await Promise.all(
    restaurants.map(async (r) => {
      const [orders, sub] = await Promise.all([getOrders(r.id), getSubscription(r.id)]);
      return { r, orders: orders.length, sub };
    })
  );

  // Estimated MRR from active plans (platform revenue)
  const mrr = rows.reduce((s, row) => s + PLANS[row.sub.plan].priceMonthly, 0);
  const trialing = rows.filter((x) => x.sub.status === "trialing").length;

  return (
    <main className="min-h-screen bg-[#f4f2ee]">
      <header className="flex items-center justify-between border-b bg-white px-5 py-3">
        <span className="font-black">🍽️ Salur · Plataforma</span>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-neutral-500">{session.name} · Super admin</span>
          <Link href="/" className="text-neutral-400">Inicio</Link>
        </div>
      </header>

      <div className="mx-auto max-w-5xl p-5">
        <h1 className="mb-4 text-2xl font-bold">Panel de la plataforma</h1>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Kpi icon="🏪" label="Restaurantes" value={String(restaurants.length)} />
          <Kpi icon="💵" label="MRR estimado" value={formatMoney(mrr, "MXN")} />
          <Kpi icon="📈" label="ARR estimado" value={formatMoney(mrr * 12, "MXN")} />
          <Kpi icon="🧪" label="En prueba" value={String(trialing)} />
        </div>

        <div className="mt-5 overflow-hidden rounded-2xl bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-neutral-50 text-xs uppercase text-neutral-400">
              <tr>
                <th className="p-3">Restaurante</th>
                <th className="p-3">Plan</th>
                <th className="p-3">Estado</th>
                <th className="p-3">Pedidos</th>
                <th className="p-3">Menú</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map(({ r, orders, sub }) => (
                <tr key={r.id}>
                  <td className="p-3">
                    <Link href={`/r/${r.slug}`} className="font-semibold text-[#E8552A]">{r.name}</Link>
                    <p className="text-xs text-neutral-400">{r.slug}.salur.app</p>
                  </td>
                  <td className="p-3">{PLANS[sub.plan].name}</td>
                  <td className="p-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs ${r.active ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"}`}>
                      {r.active ? sub.status : "suspendido"}
                    </span>
                  </td>
                  <td className="p-3">{orders}</td>
                  <td className="p-3 text-neutral-500">{r.baseCurrency}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="mb-2 mt-6 font-semibold">Planes y precios</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {PLAN_LIST.map((p) => (
            <div key={p.id} className="rounded-2xl bg-white p-4 shadow-sm">
              <h3 className="font-bold">{p.name}</h3>
              <p className="text-lg font-black">{formatMoney(p.priceMonthly, "MXN")}/mes</p>
              <p className="text-xs text-neutral-400">{formatMoney(p.priceAnnual, "MXN")}/año</p>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

function Kpi({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <div className="text-xl">{icon}</div>
      <div className="mt-1 text-xl font-black">{value}</div>
      <div className="text-xs text-neutral-500">{label}</div>
    </div>
  );
}
