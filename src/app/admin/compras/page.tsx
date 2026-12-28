import { requireAccess } from "@/lib/admin-auth";
import { getRestaurants } from "@/lib/data";
import AdminShell from "@/components/admin/AdminShell";
import ComprasView from "@/components/admin/ComprasView";

export default async function ComprasPage() {
  const session = await requireAccess("compras");
  const restaurants = await getRestaurants();
  const r = restaurants.find((x) => x.id === session.restaurantId) ?? restaurants[0];

  return (
    <AdminShell role={session.role} permissions={session.permissions} name={session.name} restaurantName={r.name} slug={r.slug} active="/admin/compras">
      <ComprasView restaurantId={r.id} currency={r.baseCurrency ?? "MXN"} />
    </AdminShell>
  );
}
