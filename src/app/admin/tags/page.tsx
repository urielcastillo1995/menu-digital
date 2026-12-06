import { requireAccess } from "@/lib/admin-auth";
import { getRestaurants, getActiveRestaurant } from "@/lib/data";
import AdminShell from "@/components/admin/AdminShell";
import MenuTagsManager from "@/components/admin/MenuTagsManager";

export default async function TagsPage() {
  const session = await requireAccess("tags");
  const restaurants = await getRestaurants();
  const r = (await getActiveRestaurant(session)) ?? restaurants.find((x) => x.id === session.restaurantId) ?? restaurants[0];

  return (
    <AdminShell role={session.role} permissions={session.permissions} name={session.name} restaurantName={r.name} slug={r.slug} active="/admin/tags">
      <h1 className="mb-1 text-2xl font-bold">Etiquetas del menú</h1>
      <p className="mb-4 text-sm text-neutral-500">
        Personaliza qué atributos usas (picante, dieta, alérgenos, badges) y edita sus opciones.
      </p>
      <MenuTagsManager brand={r.brand} />
    </AdminShell>
  );
}
