import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { updateSubscription } from "@/lib/data";
import { flags } from "@/lib/env";
import type { PlanId, BillingPeriod, SubscriptionStatus } from "@/lib/types";

async function auth() {
  try { return await requireSession(["SUPER_ADMIN"]); } catch { return null; }
}

export async function PATCH(req: NextRequest) {
  if (!await auth()) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { restaurantId, plan, period, status, nextBilling, extendDays, adminNotes } =
    (await req.json()) as {
      restaurantId: string; plan?: PlanId; period?: BillingPeriod;
      status?: SubscriptionStatus; nextBilling?: string; extendDays?: number;
      adminNotes?: string;
    };

  if (extendDays) {
    let base = new Date();
    if (flags.supabase) {
      const admin = getSupabaseAdmin();
      if (admin) {
        const { data } = await admin.from("subscriptions").select("next_billing").eq("restaurant_id", restaurantId).maybeSingle();
        if (data?.next_billing) {
          const existing = new Date(data.next_billing);
          if (existing > base) base = existing;
        }
      }
    }
    base.setDate(base.getDate() + extendDays);
    const { error } = await updateSubscription(restaurantId, { nextBilling: base.toISOString(), status: "active" });
    if (error) return NextResponse.json({ error }, { status: 500 });
    return NextResponse.json({ ok: true, newNextBilling: base.toISOString() });
  }

  if (adminNotes !== undefined) {
    if (flags.supabase) {
      const admin = getSupabaseAdmin();
      if (admin) {
        await admin.from("subscriptions").update({ admin_notes: adminNotes }).eq("restaurant_id", restaurantId);
      }
    }
    return NextResponse.json({ ok: true });
  }

  const { error } = await updateSubscription(restaurantId, {
    ...(plan && { plan }),
    ...(period && { period }),
    ...(status && { status }),
    ...(nextBilling && { nextBilling }),
  });
  if (error) return NextResponse.json({ error }, { status: 500 });
  return NextResponse.json({ ok: true });
}
