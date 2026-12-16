import { requireAccess } from "@/lib/admin-auth";
import { getActiveRestaurant, getRestaurants } from "@/lib/data";
import AdminShell from "@/components/admin/AdminShell";
import WaiterView from "@/components/admin/WaiterView";

export default async function MeseroPage() {
  const session = await requireAccess("waiter");
  const restaurants = await getRestaurants();
  const r = (await getActiveRestaurant(session)) ?? restaurants.find((x) => x.id === session.restaurantId) ?? restaurants[0];

  return (
    <AdminShell role={session.role} permissions={session.permissions} name={session.name} restaurantName={r?.name} slug={r?.slug} active="/admin/mesero">
      <WaiterView currency={r?.baseCurrency} />
    </AdminShell>
  );
}
