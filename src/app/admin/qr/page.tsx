import { requireAccess } from "@/lib/admin-auth";
import { getActiveRestaurant, getRestaurants, getTables } from "@/lib/data";
import AdminShell from "@/components/admin/AdminShell";
import QrCodes from "@/components/admin/QrCodes";
import ActiveTables from "@/components/admin/ActiveTables";

export default async function QrPage() {
  const session = await requireAccess("qr");
  const restaurants = await getRestaurants();
  const r = (await getActiveRestaurant(session)) ?? restaurants[0];
  const tables = await getTables(r.id);

  return (
    <AdminShell role={session.role} permissions={session.permissions} name={session.name} restaurantName={r.name} slug={r.slug} active="/admin/qr">
      <h1 className="mb-1 text-2xl font-bold">Códigos QR</h1>
      <p className="mb-4 text-sm text-neutral-500">
        Imprime y coloca el QR en cada mesa. Al escanearlo, el comensal abre tu menú con la mesa ya identificada.
        El “Menú general” sirve para la entrada, para llevar o redes sociales.
      </p>
      <div className="mb-4">
        <ActiveTables />
      </div>
      <QrCodes slug={r.slug} tables={tables} />
    </AdminShell>
  );
}
