import { requireAccess } from "@/lib/admin-auth";
import { getActiveRestaurant, getRestaurants } from "@/lib/data";
import AdminShell from "@/components/admin/AdminShell";
import CompartirView from "@/components/admin/CompartirView";

export default async function CompartirPage() {
  const session = await requireAccess("compartir");
  const restaurants = await getRestaurants();
  const r = (await getActiveRestaurant(session)) ?? restaurants[0];
  const menuUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? "https://menudigital-teal-psi.vercel.app"}/r/${r.slug}`;

  return (
    <AdminShell role={session.role} permissions={session.permissions} name={session.name} restaurantName={r.name} slug={r.slug} active="/admin/compartir">
      <CompartirView name={r.name} slug={r.slug} menuUrl={menuUrl} />
    </AdminShell>
  );
}
