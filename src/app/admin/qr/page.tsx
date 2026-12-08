import { requireAccess } from "@/lib/admin-auth";
import { getActiveRestaurant, getRestaurants } from "@/lib/data";
import AdminShell from "@/components/admin/AdminShell";
import TableFloorEditor from "@/components/admin/TableFloorEditor";

export default async function QrPage() {
  const session = await requireAccess("qr");
  const restaurants = await getRestaurants();
  const r = (await getActiveRestaurant(session)) ?? restaurants[0];

  return (
    <AdminShell role={session.role} permissions={session.permissions} name={session.name} restaurantName={r.name} slug={r.slug} active="/admin/qr">
      <h1 className="mb-1 text-2xl font-bold">Plano de mesas</h1>
      <p className="mb-4 text-sm text-neutral-500">
        Arrastra las mesas para posicionarlas. Haz clic en una mesa para ver su QR, cambiar nombre, forma o capacidad.
      </p>
      <TableFloorEditor slug={r.slug} />
    </AdminShell>
  );
}
