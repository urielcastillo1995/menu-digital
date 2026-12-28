import { requireAccess } from "@/lib/admin-auth";
import { getRestaurants, getActiveRestaurant } from "@/lib/data";
import AdminShell from "@/components/admin/AdminShell";
import InventoryView from "@/components/admin/InventoryView";

export default async function InventarioPage() {
  const session = await requireAccess("inventario");
  const restaurants = await getRestaurants();
  const r = (await getActiveRestaurant(session)) ?? restaurants.find((x) => x.id === session.restaurantId) ?? restaurants[0];

  return (
    <AdminShell role={session.role} permissions={session.permissions} name={session.name} restaurantName={r?.name} slug={r?.slug} active="/admin/inventario">
      <h1 className="mb-1 text-2xl font-bold">Inventario</h1>
      <p className="mb-4 text-sm text-neutral-500">Control de stock y movimientos de tus productos.</p>
      <InventoryView currency={r?.baseCurrency} />
    </AdminShell>
  );
}
