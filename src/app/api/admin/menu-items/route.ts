import { NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { getCategories, getProducts, resolveRestaurantId } from "@/lib/data";

export async function GET() {
  const session = await getSession();
  if (!session || session.restaurantId === null)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  const [categories, products] = await Promise.all([
    getCategories(restaurantId),
    getProducts(restaurantId),
  ]);
  return NextResponse.json({ categories, products });
}
