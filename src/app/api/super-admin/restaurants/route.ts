import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { flags } from "@/lib/env";

async function auth() {
  try { return await requireSession(["SUPER_ADMIN"]); } catch { return null; }
}

// PATCH — suspend/reactivate/update restaurant
export async function PATCH(req: NextRequest) {
  if (!await auth()) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, active, name, phone } = await req.json();

  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (!admin) return NextResponse.json({ error: "no db" }, { status: 500 });
    const patch: Record<string, unknown> = {};
    if (active !== undefined) patch.active = active;
    if (name !== undefined) patch.name = name;
    if (phone !== undefined) patch.phone = phone;
    await admin.from("restaurants").update(patch).eq("id", id);
  }
  return NextResponse.json({ ok: true });
}
