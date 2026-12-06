import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getRestaurantBySlug, getCategories, getProducts } from "@/lib/data";
import { planCaps } from "@/lib/plans";
import { resolveMenu } from "@/lib/tags";
import { t } from "@/lib/i18n";
import MenuExperience from "@/components/diner/MenuExperience";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const r = await getRestaurantBySlug(slug);
  if (!r) return { title: "Menú" };
  return {
    title: `${r.name} — Menú`,
    description: t(r.brand.description, "es") || `Menú digital de ${r.name}`,
    openGraph: { title: r.name, images: r.brand.bannerUrl ? [r.brand.bannerUrl] : [] },
  };
}

export default async function RestaurantPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ mesa?: string; nuevaRonda?: string }>;
}) {
  const { slug } = await params;
  const { mesa, nuevaRonda } = await searchParams;

  const restaurant = await getRestaurantBySlug(slug);
  if (!restaurant || !restaurant.active) notFound();

  const [allCategories, allProducts] = await Promise.all([
    getCategories(restaurant.id),
    getProducts(restaurant.id),
  ]);

  // Hide categories/products the admin marked as not visible.
  const categories = allCategories.filter((c) => c.visible !== false);
  const visibleCatIds = new Set(categories.map((c) => c.id));
  const products = allProducts.filter((p) => p.visible !== false && visibleCatIds.has(p.categoryId));

  const caps = planCaps(restaurant.plan);

  return (
    <MenuExperience
      restaurant={restaurant}
      categories={categories}
      products={products}
      table={mesa}
      newRound={Boolean(nuevaRonda)}
      menu={resolveMenu(restaurant.brand)}
      caps={{
        video: caps.video,
        maxLanguages: caps.maxLanguages,
        currencyConverter: caps.currencyConverter,
        chatbot: caps.chatbot,
      }}
    />
  );
}
