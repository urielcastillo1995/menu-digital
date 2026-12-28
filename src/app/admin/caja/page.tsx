import { requireAccess } from "@/lib/admin-auth";
import { getRestaurants, getActiveRestaurant } from "@/lib/data";
import AdminShell from "@/components/admin/AdminShell";
import CajaView from "@/components/admin/CajaView";

export default async function CajaPage() {
  const session = await requireAccess("caja");
  const restaurants = await getRestaurants();
  const r = (await getActiveRestaurant(session)) ?? restaurants.find((x) => x.id === session.restaurantId) ?? restaurants[0];

  return (
    <AdminShell role={session.role} permissions={session.permissions} name={session.name} restaurantName={r.name} slug={r.slug} active="/admin/caja">
      <h1 className="mb-1 text-2xl font-bold">Caja</h1>
      <p className="mb-4 text-sm text-neutral-500">Consulta la cuenta de cada mesa, imprime el ticket del cliente y libera la mesa al cobrar.</p>
      <CajaView restaurantName={r.name} slug={r.slug} currency={r.baseCurrency} userRole={session.role} />
    </AdminShell>
  );
}
