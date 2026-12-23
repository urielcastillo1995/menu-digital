import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { flags } from "@/lib/env";

async function auth() {
  try { return await requireSession(["SUPER_ADMIN"]); } catch { return null; }
}

// POST — create new restaurant + subscription + owner staff
export async function POST(req: NextRequest) {
  if (!await auth()) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { name, slug, plan, ownerName, ownerEmail, ownerPassword } =
    (await req.json()) as { name: string; slug: string; plan: string; ownerName: string; ownerEmail: string; ownerPassword: string };

  if (!name || !slug || !ownerEmail || !ownerPassword)
    return NextResponse.json({ error: "Faltan campos requeridos" }, { status: 400 });

  if (!flags.supabase) {
    return NextResponse.json({ error: "Solo disponible en modo Supabase" }, { status: 400 });
  }

  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ error: "no db" }, { status: 500 });

  // 1. Create restaurant
  const { data: rest, error: restErr } = await admin
    .from("restaurants")
    .insert({ name, slug: slug.toLowerCase().replace(/\s+/g, "-"), plan, active: true })
    .select("id")
    .single();
  if (restErr) return NextResponse.json({ error: restErr.message }, { status: 500 });

  const restaurantId = rest.id;

  // 2. Create subscription (trialing, 30-day trial)
  const trialEnd = new Date();
  trialEnd.setDate(trialEnd.getDate() + 30);
  await admin.from("subscriptions").insert({
    restaurant_id: restaurantId, plan, period: "monthly",
    status: "trialing", trial_start: new Date().toISOString().slice(0, 10),
    trial_end: trialEnd.toISOString().slice(0, 10),
  });

  // 3. Create owner staff
  const { error: staffErr } = await admin.from("staff").insert({
    restaurant_id: restaurantId, name: ownerName || ownerEmail,
    email: ownerEmail.toLowerCase(), password: ownerPassword,
    role: "RESTAURANT_ADMIN", permissions: [],
  });
  if (staffErr) {
    // Rollback: delete restaurant (cascade deletes sub)
    await admin.from("restaurants").delete().eq("id", restaurantId);
    return NextResponse.json({ error: staffErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, restaurantId });
}

// PATCH — suspend/reactivate/update restaurant
export async function PATCH(req: NextRequest) {
  if (!await auth()) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, active, name, phone, blockedFeatures } = await req.json();

  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (!admin) return NextResponse.json({ error: "no db" }, { status: 500 });
    const patch: Record<string, unknown> = {};
    if (active !== undefined) patch.active = active;
    if (name !== undefined) patch.name = name;
    if (phone !== undefined) patch.phone = phone;
    if (blockedFeatures !== undefined) patch.blocked_features = blockedFeatures;
    await admin.from("restaurants").update(patch).eq("id", id);
  }
  return NextResponse.json({ ok: true });
}

// DELETE — permanently delete a restaurant and all its data
export async function DELETE(req: NextRequest) {
  if (!await auth()) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = (await req.json()) as { id: string };
  if (!id) return NextResponse.json({ error: "id requerido" }, { status: 400 });

  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (!admin) return NextResponse.json({ error: "no db" }, { status: 500 });
    const { error } = await admin.from("restaurants").delete().eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
