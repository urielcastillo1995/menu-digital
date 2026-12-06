import { requireAccess } from "@/lib/admin-auth";
import { getRestaurants, getOrders } from "@/lib/data";
import AdminShell from "@/components/admin/AdminShell";
import OrdersBoard from "@/components/admin/OrdersBoard";

export default async function OrdersPage() {
  const session = await requireAccess("orders");
  const restaurants = await getRestaurants();
  const restaurant = restaurants.find((r) => r.id === session.restaurantId) ?? restaurants[0];
  const orders = await getOrders(restaurant.id);

  return (
    <AdminShell role={session.role} permissions={session.permissions} name={session.name} restaurantName={restaurant.name} slug={restaurant.slug} active="/admin/orders">
      <h1 className="mb-4 text-2xl font-bold">Pedidos en vivo</h1>
      <OrdersBoard initialOrders={orders} currency={restaurant.baseCurrency} />
    </AdminShell>
  );
}
