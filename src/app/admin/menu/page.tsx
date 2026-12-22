import { requireAccess } from "@/lib/admin-auth";
import { getRestaurants, getCategories, getProducts } from "@/lib/data";
import { PLANS } from "@/lib/plans";
import { resolveMenu } from "@/lib/tags";
import AdminShell from "@/components/admin/AdminShell";
import MenuManager from "@/components/admin/MenuManager";

export default async function MenuPage() {
  const session = await requireAccess("menu");
  const restaurants = await getRestaurants();
  const restaurant = restaurants.find((r) => r.id === session.restaurantId) ?? restaurants[0];
  const [categories, products] = await Promise.all([
    getCategories(restaurant.id),
    getProducts(restaurant.id),
  ]);
  const plan = PLANS[restaurant.plan as keyof typeof PLANS] ?? PLANS["pro"];

  return (
    <AdminShell role={session.role} permissions={session.permissions} name={session.name} restaurantName={restaurant.name} slug={restaurant.slug} active="/admin/menu">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Menú</h1>
        <span className="text-xs text-neutral-500">
          {products.length}{plan.maxProducts ? ` / ${plan.maxProducts}` : ""} productos
        </span>
      </div>
      <MenuManager
        categories={categories}
        products={products}
        currency={restaurant.baseCurrency}
        role={session.role}
        maxLanguages={plan.languages}
        videoAllowed={plan.video}
        maxProducts={plan.maxProducts}
        menu={resolveMenu(restaurant.brand)}
      />
    </AdminShell>
  );
}
