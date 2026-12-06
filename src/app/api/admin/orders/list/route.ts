import { NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { getOrders, resolveRestaurantId } from "@/lib/data";

export async function GET() {
  const session = await getSession();
  if (!session || session.restaurantId === null) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId;
  const orders = await getOrders(restaurantId);
  return NextResponse.json({ orders });
}
