import { notFound } from "next/navigation";
import { getRestaurantBySlug } from "@/lib/data";
import CartView from "@/components/diner/CartView";

export default async function CartPage({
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

  return (
    <CartView
      slug={restaurant.slug}
      restaurantName={restaurant.name}
      baseCurrency={restaurant.baseCurrency}
      tipPresets={restaurant.tipPresets}
      deliveryFee={restaurant.deliveryFee}
      deliveryEtaMin={restaurant.deliveryEtaMin ?? 40}
      taxIncluded={restaurant.taxIncluded}
      primaryColor={restaurant.brand.primaryColor}
      transfer={restaurant.brand.transfer}
      payments={restaurant.brand.payments}
      cardProcessor={restaurant.brand.cardProcessor}
      mpPublicKey={restaurant.brand.mpPublicKey}
      stripePublicKey={restaurant.brand.stripePublicKey}
      table={mesa}
      hoursWeekly={restaurant.brand.hoursWeekly}
      manualClosedDate={restaurant.brand.manualClosedDate}
      enabledOrderTypes={restaurant.brand.enabledOrderTypes}
      pickupBonus={restaurant.brand.pickupBonus}
    />
  );
}
