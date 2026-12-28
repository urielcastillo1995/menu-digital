import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const restaurantId = req.nextUrl.searchParams.get("restaurantId") ?? session.restaurantId;
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ suppliers: [] });

  const { data } = await admin
    .from("suppliers")
    .select("*")
    .eq("restaurant_id", restaurantId)
    .order("name");

  return NextResponse.json({ suppliers: data ?? [] });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { restaurantId, name, phone, email, contact_name, notes } = await req.json();
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ error: "db unavailable" }, { status: 503 });

  const { data, error } = await admin
    .from("suppliers")
    .insert({ restaurant_id: restaurantId, name, phone: phone || null, email: email || null, contact_name: contact_name || null, notes: notes || null })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, supplier: data });
}

export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await req.json();
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ error: "db unavailable" }, { status: 503 });

  await admin.from("suppliers").delete().eq("id", id);
  return NextResponse.json({ ok: true });
}
