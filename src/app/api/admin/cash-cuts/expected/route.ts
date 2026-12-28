import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const restaurantId = req.nextUrl.searchParams.get("restaurantId") ?? session.restaurantId;
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ expectedCash: 0 });

  // Sum cash payments from orders today
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const { data } = await admin
    .from("orders")
    .select("total")
    .eq("restaurant_id", restaurantId)
    .eq("payment_method", "cash")
    .gte("created_at", today.toISOString());

  const expectedCash = (data ?? []).reduce((sum: number, o: { total: number }) => sum + (o.total ?? 0), 0);
  return NextResponse.json({ expectedCash });
}
