import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { updateRestaurant, resolveRestaurantId } from "@/lib/data";
import type { Brand, Restaurant } from "@/lib/types";

export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!session || session.restaurantId === null || session.role !== "RESTAURANT_ADMIN") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const patch = (await req.json()) as Partial<Restaurant> & { brand?: Brand };
  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId;
  await updateRestaurant(restaurantId, patch);
  return NextResponse.json({ ok: true });
}
