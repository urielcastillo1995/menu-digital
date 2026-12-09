import { requireAccess } from "@/lib/admin-auth";
import { getActiveRestaurant, getRestaurants } from "@/lib/data";
import AdminShell from "@/components/admin/AdminShell";
import LoyaltyView from "@/components/admin/LoyaltyView";

export default async function LoyaltyPage() {
  const session = await requireAccess("loyalty");
  const restaurants = await getRestaurants();
  const r = (await getActiveRestaurant(session)) ?? restaurants[0];

  return (
    <AdminShell role={session.role} permissions={session.permissions} name={session.name} restaurantName={r.name} slug={r.slug} active="/admin/loyalty">
      <h1 className="mb-1 text-2xl font-bold">Fidelizacion</h1>
      <p className="mb-4 text-sm text-neutral-500">
        Programa de tarjeta de sellos. Los clientes ganan un sello por cada pedido entregado que supere la compra minima.
      </p>
      <LoyaltyView />
    </AdminShell>
  );
}
