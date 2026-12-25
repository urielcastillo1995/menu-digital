import { getSupabaseAdmin } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
// Solo expone claves públicas (no secretos)
const PUBLIC_KEYS = ["support_whatsapp"];

export async function GET() {
  const admin = await getSupabaseAdmin();
  const { data } = await admin!.from("platform_settings").select("key, value").in("key", PUBLIC_KEYS);
  const settings: Record<string, string> = {};
  for (const row of data ?? []) settings[row.key] = row.value;
  return NextResponse.json({ settings }, { headers: { "Cache-Control": "public, max-age=60" } });
}
