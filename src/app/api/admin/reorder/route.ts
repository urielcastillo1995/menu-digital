import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { reorderCategories, reorderProducts, resolveRestaurantId } from "@/lib/data";

// Persist a new display order. Body: { kind: "category"|"product", ids: string[] }
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || session.restaurantId === null) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { kind, ids } = (await req.json()) as { kind: "category" | "product"; ids: string[] };
  if (!Array.isArray(ids)) return NextResponse.json({ error: "bad_ids" }, { status: 400 });

  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  if (kind === "category") await reorderCategories(ids, restaurantId);
  else await reorderProducts(ids, restaurantId);

  return NextResponse.json({ ok: true });
}
