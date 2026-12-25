import { getSupabaseAdmin } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { name, whatsapp, restaurant_name, city } = await req.json();
  if (!name || !whatsapp || !restaurant_name) {
    return NextResponse.json({ error: "Faltan campos requeridos" }, { status: 400 });
  }
  const admin = await getSupabaseAdmin();
  if (admin) {
    await admin.from("leads").insert({ name, whatsapp, restaurant_name, city: city ?? "" });
  }
  return NextResponse.json({ ok: true });
}

export async function GET() {
  const admin = await getSupabaseAdmin();
  if (!admin) return NextResponse.json({ leads: [] });
  const { data } = await admin
    .from("leads")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);
  return NextResponse.json({ leads: data ?? [] });
}
