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

  // Get the last apertura of the day to use as the session start
  const { data: apertura } = await admin
    .from("cash_cuts")
    .select("counted_cash, created_at")
    .eq("restaurant_id", restaurantId)
    .eq("type", "apertura")
    .gte("created_at", today.toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const fondoInicial = apertura?.counted_cash ?? 0;
  // Count sales only from the last apertura (or start of day if no apertura)
  const sessionStart = apertura?.created_at ?? today.toISOString();

  const { data: orders } = await admin
    .from("orders")
    .select("total, payment_method")
    .eq("restaurant_id", restaurantId)
    .gte("created_at", sessionStart);

  const allOrders = orders ?? [];
  const salesCash = allOrders.filter((o: { payment_method: string }) => o.payment_method === "cash").reduce((s: number, o: { total: number }) => s + (o.total ?? 0), 0);
  const salesCard = allOrders.filter((o: { payment_method: string }) => o.payment_method === "card").reduce((s: number, o: { total: number }) => s + (o.total ?? 0), 0);
  const salesTransfer = allOrders.filter((o: { payment_method: string }) => o.payment_method === "transfer").reduce((s: number, o: { total: number }) => s + (o.total ?? 0), 0);
  const salesTotal = allOrders.reduce((s: number, o: { total: number }) => s + (o.total ?? 0), 0);

  const expectedCash = fondoInicial + salesCash;

  return NextResponse.json({ expectedCash, fondoInicial, salesCash, salesCard, salesTransfer, salesTotal, sessionStart });
}
