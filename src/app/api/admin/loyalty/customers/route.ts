import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { resolveRestaurantId } from "@/lib/data";
import { getLoyaltyCustomers, getLoyaltyEvents, getLoyaltyCustomerById, adjustStampsManually, redeemReward } from "@/lib/loyalty";

async function guard() {
  const session = await getSession();
  if (!session || session.restaurantId === null) return null;
  return session;
}

// GET  /api/admin/loyalty/customers          → list
// GET  /api/admin/loyalty/customers?id=...   → detail with events
export async function GET(req: NextRequest) {
  const session = await guard();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;

  const id = req.nextUrl.searchParams.get("id");
  if (id) {
    const customer = await getLoyaltyCustomerById(id);
    if (!customer || customer.restaurantId !== restaurantId)
      return NextResponse.json({ error: "not found" }, { status: 404 });
    const events = await getLoyaltyEvents(id);
    return NextResponse.json({ customer, events });
  }

  const customers = await getLoyaltyCustomers(restaurantId);
  return NextResponse.json({ customers });
}

// POST /api/admin/loyalty/customers
// body: { action: "adjust", customerId, delta, reason }
//     | { action: "redeem", customerId }
export async function POST(req: NextRequest) {
  const session = await guard();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  const body = await req.json();

  if (body.action === "adjust") {
    const customer = await adjustStampsManually({
      customerId: body.customerId,
      restaurantId,
      delta: Number(body.delta),
      reason: String(body.reason ?? "Ajuste manual"),
    });
    return NextResponse.json({ customer });
  }

  if (body.action === "redeem") {
    const customer = await redeemReward({ customerId: body.customerId, restaurantId });
    if (!customer) return NextResponse.json({ error: "No hay sellos suficientes o cliente no existe" }, { status: 400 });
    return NextResponse.json({ customer });
  }

  return NextResponse.json({ error: "unknown action" }, { status: 400 });
}
