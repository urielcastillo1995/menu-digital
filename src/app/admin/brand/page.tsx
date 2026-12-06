import { requireAccess } from "@/lib/admin-auth";
import { getRestaurants, getActiveRestaurant, getProducts } from "@/lib/data";
import { t } from "@/lib/i18n";
import AdminShell from "@/components/admin/AdminShell";
import BrandEditor from "@/components/admin/BrandEditor";
import CheckoutSuggestionsPicker from "@/components/admin/CheckoutSuggestionsPicker";

export default async function BrandPage() {
  const session = await requireAccess("brand");
  const restaurants = await getRestaurants();
  const r = (await getActiveRestaurant(session)) ?? restaurants.find((x) => x.id === session.restaurantId) ?? restaurants[0];
  const products = await getProducts(r.id);
  const pickerItems = products.map((p) => ({ id: p.id, name: t(p.name, "es"), suggest: Boolean(p.suggestAtCheckout) }));

  return (
    <AdminShell role={session.role} permissions={session.permissions} name={session.name} restaurantName={r.name} slug={r.slug} active="/admin/brand">
      <h1 className="mb-4 text-2xl font-bold">Marca y negocio</h1>
      <BrandEditor restaurant={r} />
      <div className="mt-4">
        <CheckoutSuggestionsPicker products={pickerItems} />
      </div>
    </AdminShell>
  );
}
