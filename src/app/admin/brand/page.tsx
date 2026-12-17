import { requireAccess } from "@/lib/admin-auth";
import { getRestaurants, getActiveRestaurant, getProducts, getCategories } from "@/lib/data";
import { t } from "@/lib/i18n";
import AdminShell from "@/components/admin/AdminShell";
import BrandEditor from "@/components/admin/BrandEditor";

export default async function BrandPage() {
  const session = await requireAccess("brand");
  const restaurants = await getRestaurants();
  const r = (await getActiveRestaurant(session)) ?? restaurants.find((x) => x.id === session.restaurantId) ?? restaurants[0];
  const [products, categories] = await Promise.all([getProducts(r.id), getCategories(r.id)]);
  const suggestionProducts = products.map((p) => ({ id: p.id, name: t(p.name, "es"), categoryId: p.categoryId, suggest: Boolean(p.suggestAtCheckout) }));
  const suggestionCategories = categories.map((c) => ({ id: c.id, name: t(c.name, "es") }));

  return (
    <AdminShell role={session.role} permissions={session.permissions} name={session.name} restaurantName={r.name} slug={r.slug} active="/admin/brand">
      <h1 className="mb-4 text-2xl font-bold">Marca y negocio</h1>
      <BrandEditor restaurant={r} suggestionProducts={suggestionProducts} suggestionCategories={suggestionCategories} />
    </AdminShell>
  );
}
