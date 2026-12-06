import { notFound } from "next/navigation";
import { getOrder, getRestaurantBySlug, updatePaymentStatus } from "@/lib/data";
import { stripe } from "@/lib/stripe";
import { flags } from "@/lib/env";
import OrderStatusView from "@/components/diner/OrderStatusView";

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; id: string }>;
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { slug, id } = await params;
  const { session_id } = await searchParams;

  // Returning from Stripe Checkout: confirm the payment and mark it paid.
  if (session_id && flags.stripe) {
    const sdk = stripe();
    if (sdk) {
      try {
        const session = await sdk.checkout.sessions.retrieve(session_id);
        if (session.payment_status === "paid" && session.metadata?.orderId === id) {
          await updatePaymentStatus(id, "paid");
        }
      } catch {
        /* ignore */
      }
    }
  }

  const [restaurant, order] = await Promise.all([
    getRestaurantBySlug(slug),
    getOrder(id),
  ]);
  if (!restaurant || !order) notFound();

  return (
    <OrderStatusView
      slug={slug}
      order={order}
      primaryColor={restaurant.brand.primaryColor}
      restaurantWhatsapp={restaurant.socials?.whatsapp}
      restaurantName={restaurant.name}
    />
  );
}
