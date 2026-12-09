import { NextRequest, NextResponse } from "next/server";
import { getLoyaltyConfig, getLoyaltyCustomerByPhone, getLoyaltyEvents } from "@/lib/loyalty";
import { getRestaurants } from "@/lib/data";

// Public endpoint: GET /api/loyalty/check?slug=...&phone=...
export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("slug");
  const phone = req.nextUrl.searchParams.get("phone");
  if (!slug || !phone) return NextResponse.json({ error: "missing params" }, { status: 400 });

  const restaurants = await getRestaurants();
  const restaurant = restaurants.find((r) => r.slug === slug);
  if (!restaurant) return NextResponse.json({ error: "not found" }, { status: 404 });

  const [config, customer] = await Promise.all([
    getLoyaltyConfig(restaurant.id),
    getLoyaltyCustomerByPhone(restaurant.id, phone),
  ]);

  if (!config || !config.active) return NextResponse.json({ error: "no_program" }, { status: 404 });
  if (!customer) return NextResponse.json({ config, customer: null });

  const events = await getLoyaltyEvents(customer.id);
  return NextResponse.json({ config, customer, events });
}

// Internal endpoint: POST /api/loyalty/check  (award stamp from order)
export async function POST(req: NextRequest) {
  const { restaurantId, phone, name, orderId, orderTotal } = await req.json();
  if (!restaurantId || !phone || !orderTotal) return NextResponse.json({ ok: false });
  const { awardStamp } = await import("@/lib/loyalty");
  const result = await awardStamp({ restaurantId, phone, name, orderId, orderTotal });
  return NextResponse.json(result);
}
