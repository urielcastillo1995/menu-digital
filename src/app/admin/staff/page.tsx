import { requireAccess } from "@/lib/admin-auth";
import { getRestaurants, getActiveRestaurant, getStaff } from "@/lib/data";
import AdminShell from "@/components/admin/AdminShell";
import StaffManager from "@/components/admin/StaffManager";

export default async function StaffPage() {
  const session = await requireAccess("staff");
  const restaurants = await getRestaurants();
  const r = (await getActiveRestaurant(session)) ?? restaurants.find((x) => x.id === session.restaurantId) ?? restaurants[0];
  const staff = await getStaff(r.id);

  return (
    <AdminShell role={session.role} permissions={session.permissions} name={session.name} restaurantName={r.name} slug={r.slug} active="/admin/staff">
      <h1 className="mb-1 text-2xl font-bold">Personal</h1>
      <p className="mb-4 text-sm text-neutral-500">Agrega a tu equipo y dales acceso con su propio usuario.</p>
      <StaffManager initialStaff={staff} loginUrl="/admin/login" />
    </AdminShell>
  );
}
