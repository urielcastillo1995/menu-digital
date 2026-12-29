import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getRestaurantBySlug, getCategories, getProducts } from "@/lib/data";
import KioskExperience from "@/components/kiosk/KioskExperience";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const r = await getRestaurantBySlug(slug);
  if (!r) return { title: "Kiosco" };
  return { title: `${r.name} — Kiosco`, description: `Realiza tu pedido en ${r.name}` };
}

export default async function KioskPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const restaurant = await getRestaurantBySlug(slug);
  if (!restaurant) notFound();

  const [categories, products] = await Promise.all([
    getCategories(restaurant.id),
    getProducts(restaurant.id),
  ]);

  const visibleCats = categories.filter((c) => c.visible !== false);
  const visibleProds = products.filter((p) => p.available !== false && p.visible !== false);

  return (
    <KioskExperience
      restaurant={restaurant}
      categories={visibleCats}
      products={visibleProds}
    />
  );
}
