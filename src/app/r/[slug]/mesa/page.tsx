import { notFound } from "next/navigation";
import { getRestaurantBySlug, getProducts } from "@/lib/data";
import { t } from "@/lib/i18n";
import TableRoom from "@/components/diner/TableRoom";

export default async function MesaPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ mesa?: string }>;
}) {
  const { slug } = await params;
  const { mesa } = await searchParams;
  const restaurant = await getRestaurantBySlug(slug);
  if (!restaurant) notFound();
  if (!mesa) notFound();

  const products = await getProducts(restaurant.id);
  const suggestions = products
    .filter((p) => p.suggestAtCheckout && p.available && p.visible !== false)
    .map((p) => ({ id: p.id, name: t(p.name, "es"), price: p.price, imageUrl: p.imageUrl }));

  return (
    <TableRoom
      slug={restaurant.slug}
      mesa={mesa}
      baseCurrency={restaurant.baseCurrency}
      primaryColor={restaurant.brand.primaryColor}
      transfer={restaurant.brand.transfer}
      payments={restaurant.brand.payments}
      suggestions={suggestions}
    />
  );
}
