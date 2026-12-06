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
  const { restaurantId, plan, period, status, nextBilling, extendDays } =
    (await req.json()) as {
      restaurantId: string; plan?: PlanId; period?: BillingPeriod;
      status?: SubscriptionStatus; nextBilling?: string; extendDays?: number;
    };

  if (extendDays && flags.supabase) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const { data } = await admin.from("subscriptions").select("next_billing").eq("restaurant_id", restaurantId).maybeSingle();
      const base = data?.next_billing ? new Date(data.next_billing) : new Date();
      if (base < new Date()) base.setTime(new Date().getTime());
      base.setDate(base.getDate() + extendDays);
      await updateSubscription(restaurantId, { nextBilling: base.toISOString(), status: "active" });
      return NextResponse.json({ ok: true });
    }
  }

  await updateSubscription(restaurantId, {
    ...(plan && { plan }),
    ...(period && { period }),
    ...(status && { status }),
    ...(nextBilling && { nextBilling }),
  });
  return NextResponse.json({ ok: true });
}
