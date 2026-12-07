import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { PLANS } from "@/lib/plans";
import { flags } from "@/lib/env";
import type { PlanId } from "@/lib/types";

async function auth() {
  try { return await requireSession(["SUPER_ADMIN"]); } catch { return null; }
}

// GET — returns current plan definitions (DB overrides merged over code defaults)
export async function GET() {
  const plans = { ...PLANS };

  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const { data } = await admin
        .from("platform_config")
        .select("value")
        .eq("key", "plans")
        .maybeSingle();
      if (data?.value) {
        const overrides = data.value as Partial<typeof PLANS>;
        for (const id of Object.keys(overrides) as PlanId[]) {
          if (plans[id]) plans[id] = { ...plans[id], ...overrides[id] };
        }
      }
    }
  }

  return NextResponse.json(plans);
}

// PATCH — merge plan overrides into platform_config (preserves other plans)
export async function PATCH(req: NextRequest) {
  if (!await auth()) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await req.json() as Partial<typeof PLANS>;

  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (!admin) return NextResponse.json({ error: "no db" }, { status: 500 });

    // Read existing overrides first so we don't wipe other plans
    const { data } = await admin.from("platform_config").select("value").eq("key", "plans").maybeSingle();
    const existing = (data?.value ?? {}) as Partial<typeof PLANS>;
    const merged = { ...existing, ...body };

    const { error } = await admin.from("platform_config").upsert({
      key: "plans",
      value: merged,
      updated_at: new Date().toISOString(),
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
