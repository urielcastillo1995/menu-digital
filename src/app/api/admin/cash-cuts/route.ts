import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const restaurantId = req.nextUrl.searchParams.get("restaurantId") ?? session.restaurantId;
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ cuts: [] });

  const { data } = await admin
    .from("cash_cuts")
    .select("*")
    .eq("restaurant_id", restaurantId)
    .order("created_at", { ascending: false })
    .limit(50);

  return NextResponse.json({ cuts: data ?? [] });
}

const CAJA_ROLES = ["RESTAURANT_ADMIN", "SUPER_ADMIN"] as const;

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!CAJA_ROLES.includes(session.role as typeof CAJA_ROLES[number])) {
    return NextResponse.json({ error: "Solo el administrador puede abrir o cerrar caja" }, { status: 403 });
  }

  const body = await req.json();
  const { restaurantId, notes, expectedCash, countedCash, denominations, type } = body;

  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ error: "db unavailable" }, { status: 503 });

  const difference = (countedCash ?? 0) - (expectedCash ?? 0);

  const { data, error } = await admin
    .from("cash_cuts")
    .insert({
      restaurant_id: restaurantId ?? session.restaurantId,
      created_by: session.name,
      notes: notes ?? null,
      expected_cash: expectedCash ?? 0,
      counted_cash: countedCash ?? 0,
      difference,
      denominations: denominations ?? {},
      type: type ?? "corte",
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ cut: data });
}
