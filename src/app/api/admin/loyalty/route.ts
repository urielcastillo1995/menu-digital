import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { resolveRestaurantId } from "@/lib/data";
import { getLoyaltyConfig, saveLoyaltyConfig } from "@/lib/loyalty";

async function guard() {
  const session = await getSession();
  if (!session || session.restaurantId === null) return null;
  return session;
}

export async function GET() {
  const session = await guard();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  const config = await getLoyaltyConfig(restaurantId);
  return NextResponse.json({ config });
}

export async function POST(req: NextRequest) {
  const session = await guard();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  const body = await req.json();
  const config = await saveLoyaltyConfig(restaurantId, {
    active: body.active,
    stampsRequired: body.stampsRequired,
    minPurchase: body.minPurchase,
    rewardDescription: body.rewardDescription,
    rewardProductId: body.rewardProductId ?? null,
  });
  return NextResponse.json({ config });
}
