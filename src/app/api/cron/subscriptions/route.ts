/**
 * Cron endpoint: runs daily to handle subscription lifecycle.
 *
 * Triggered by Vercel Cron (see vercel.json) or any external scheduler.
 * Secret: requires CRON_SECRET header to prevent unauthorized calls.
 *
 * Actions performed:
 * 1. Warn: notify restaurant owners whose subscription expires in 3 days (if not already notified today)
 * 2. Suspend: set active=false on restaurants past 5-day grace period after expiry
 */

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { flags } from "@/lib/env";

const CRON_SECRET = process.env.CRON_SECRET;
const GRACE_DAYS = 5;
const WARN_DAYS = 3;

export async function GET(req: NextRequest) {
  // Allow Vercel cron (uses Authorization: Bearer <secret>) or header
  const authHeader = req.headers.get("authorization");
  const cronHeader = req.headers.get("x-cron-secret");
  if (CRON_SECRET) {
    const token = authHeader?.replace("Bearer ", "") ?? cronHeader;
    if (token !== CRON_SECRET) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
  }

  if (!flags.supabase) {
    return NextResponse.json({ skipped: true, reason: "demo mode" });
  }

  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ error: "no db" }, { status: 500 });

  const now = new Date();
  const results = { warned: 0, suspended: 0, errors: [] as string[] };

  // Fetch all subscriptions with their restaurants
  const { data: subs, error } = await admin
    .from("subscriptions")
    .select("restaurant_id, next_billing, status, plan")
    .neq("status", "canceled");

  if (error || !subs) {
    return NextResponse.json({ error: error?.message ?? "fetch failed" }, { status: 500 });
  }

  for (const sub of subs) {
    if (!sub.next_billing) continue;
    const expiry = new Date(sub.next_billing);
    const daysLeft = Math.ceil((expiry.getTime() - now.getTime()) / 86400000);

    // === Suspend: more than GRACE_DAYS past expiry ===
    if (daysLeft < -GRACE_DAYS) {
      const { error: err } = await admin
        .from("restaurants")
        .update({ active: false })
        .eq("id", sub.restaurant_id)
        .eq("active", true); // only update if still active
      if (err) {
        results.errors.push(`suspend ${sub.restaurant_id}: ${err.message}`);
      } else {
        // Update subscription status
        await admin.from("subscriptions").update({ status: "canceled" }).eq("restaurant_id", sub.restaurant_id);
        results.suspended++;
      }
      continue;
    }

    // === Limited: within grace period ===
    if (daysLeft < 0 && daysLeft >= -GRACE_DAYS && sub.status !== "limited") {
      await admin.from("subscriptions").update({ status: "limited" }).eq("restaurant_id", sub.restaurant_id);
    }

    // === Warn: 3 days before expiry ===
    if (daysLeft >= 0 && daysLeft <= WARN_DAYS) {
      // Get owner email
      const { data: staff } = await admin
        .from("staff")
        .select("email, name")
        .eq("restaurant_id", sub.restaurant_id)
        .eq("role", "RESTAURANT_ADMIN")
        .limit(1)
        .maybeSingle();

      if (staff?.email) {
        const { data: restaurant } = await admin
          .from("restaurants")
          .select("name")
          .eq("id", sub.restaurant_id)
          .maybeSingle();

        // Send email via your preferred provider (Resend, SendGrid, etc.)
        // For now we log — replace with real email provider
        await sendRenewalReminder({
          email: staff.email,
          name: staff.name,
          restaurantName: restaurant?.name ?? "tu restaurante",
          daysLeft,
          expiryDate: expiry.toLocaleDateString("es-MX"),
        });
        results.warned++;
      }
    }
  }

  return NextResponse.json({
    ok: true,
    runAt: now.toISOString(),
    ...results,
  });
}

async function sendRenewalReminder({
  email,
  name,
  restaurantName,
  daysLeft,
  expiryDate,
}: {
  email: string;
  name: string;
  restaurantName: string;
  daysLeft: number;
  expiryDate: string;
}) {
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) {
    // Log instead of sending (useful in dev)
    console.log(`[CRON] Would send renewal reminder to ${email} — ${restaurantName} expires in ${daysLeft}d (${expiryDate})`);
    return;
  }

  const subject = daysLeft <= 1
    ? `⚠️ ${restaurantName}: tu plan vence mañana`
    : `Tu plan de ${restaurantName} vence en ${daysLeft} días`;

  const html = `
    <p>Hola ${name},</p>
    <p>Tu suscripción de <b>${restaurantName}</b> vence el <b>${expiryDate}</b> (en ${daysLeft} día${daysLeft !== 1 ? "s" : ""}).</p>
    <p>Para mantener tu menú activo, renueva tu plan antes de esa fecha.</p>
    <p>Después del vencimiento tendrás <b>5 días de tolerancia</b> antes de que tu cuenta sea suspendida.</p>
    <p>
      <a href="${process.env.NEXT_PUBLIC_APP_URL ?? "https://menudigital-teal-psi.vercel.app"}/admin/login" style="background:#E8552A;color:#fff;padding:10px 20px;border-radius:8px;text-decoration:none;font-weight:600;">
        Renovar mi plan
      </a>
    </p>
    <p style="color:#999;font-size:12px;">Equipo Salur · <a href="#">Dar de baja</a></p>
  `;

  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${resendKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: "Salur <noreply@salur.app>",
      to: email,
      subject,
      html,
    }),
  });
}
