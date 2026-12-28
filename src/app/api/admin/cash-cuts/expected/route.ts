import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const restaurantId = req.nextUrl.searchParams.get("restaurantId") ?? session.restaurantId;
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ expectedCash: 0 });

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Sum cash payments from orders today
  const { data: orders } = await admin
    .from("orders")
    .select("total")
    .eq("restaurant_id", restaurantId)
    .eq("payment_method", "cash")
    .gte("created_at", today.toISOString());

  const salesCash = (orders ?? []).reduce((sum: number, o: { total: number }) => sum + (o.total ?? 0), 0);

  // Add today's opening fund (last apertura of the day)
  const { data: apertura } = await admin
    .from("cash_cuts")
    .select("counted_cash")
    .eq("restaurant_id", restaurantId)
    .eq("type", "apertura")
    .gte("created_at", today.toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const fondoInicial = apertura?.counted_cash ?? 0;
  const expectedCash = fondoInicial + salesCash;

  return NextResponse.json({ expectedCash, fondoInicial, salesCash });
}
