/**
 * Cron endpoint: runs daily at 9am (see vercel.json).
 * Secret: CRON_SECRET env var (Authorization: Bearer or x-cron-secret header).
 *
 * Actions:
 * 1. Warn: send email 3 days before expiry (via Resend if RESEND_API_KEY is set)
 * 2. Limited: set status="limited" on day 0 (5-day grace period starts)
 * 3. Suspend: set active=false after 5-day grace period
 */

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { flags } from "@/lib/env";

const CRON_SECRET = process.env.CRON_SECRET;
const GRACE_DAYS = 5;
const WARN_DAYS = 3;
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://menudigital-teal-psi.vercel.app";

export async function GET(req: NextRequest) {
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
  const results = { warned: 0, suspended: 0, emailsSent: 0, errors: [] as string[] };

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
        .eq("active", true);
      if (err) {
        results.errors.push(`suspend ${sub.restaurant_id}: ${err.message}`);
      } else {
        await admin.from("subscriptions").update({ status: "canceled" }).eq("restaurant_id", sub.restaurant_id);
        results.suspended++;
      }
      continue;
    }

    // === Limited: within grace period ===
    if (daysLeft < 0 && daysLeft >= -GRACE_DAYS && sub.status !== "limited") {
      await admin.from("subscriptions").update({ status: "limited" }).eq("restaurant_id", sub.restaurant_id);
    }

    // === Warn: 3 days before expiry — send email ===
    if (daysLeft >= 0 && daysLeft <= WARN_DAYS) {
      const [staffResult, restaurantResult] = await Promise.all([
        admin.from("staff").select("email, name").eq("restaurant_id", sub.restaurant_id)
          .eq("role", "RESTAURANT_ADMIN").limit(1).maybeSingle(),
        admin.from("restaurants").select("name").eq("id", sub.restaurant_id).maybeSingle(),
      ]);

      const staff = staffResult.data;
      if (!staff) continue;

      const sent = await sendEmail({
        email: staff.email,
        name: staff.name,
        restaurantName: restaurantResult.data?.name ?? "tu restaurante",
        daysLeft,
        expiryDate: expiry.toLocaleDateString("es-MX"),
      });

      if (sent) results.emailsSent++;
      results.warned++;
    }
  }

  return NextResponse.json({ ok: true, runAt: now.toISOString(), ...results });
}

async function sendEmail({ email, name, restaurantName, daysLeft, expiryDate }: {
  email: string; name: string; restaurantName: string; daysLeft: number; expiryDate: string;
}): Promise<boolean> {
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) {
    console.log(`[CRON:email] Sin RESEND_API_KEY — ${email} (${restaurantName}, ${daysLeft}d)`);
    return false;
  }

  const subject = daysLeft <= 1
    ? `⚠️ ${restaurantName}: tu plan vence mañana`
    : `Tu plan de ${restaurantName} vence en ${daysLeft} días`;

  const html = `
    <div style="font-family:sans-serif;max-width:480px;margin:auto;padding:24px">
      <p style="font-size:24px;font-weight:900;color:#E8552A;margin:0 0 16px">Salur</p>
      <h2 style="margin:0 0 8px">Recordatorio de renovación</h2>
      <p>Hola <b>${name}</b>,</p>
      <p>Tu suscripción de <b>${restaurantName}</b> vence el <b>${expiryDate}</b>
         (en ${daysLeft} día${daysLeft !== 1 ? "s" : ""}).</p>
      <p>Para mantener tu menú activo, renueva tu plan antes de esa fecha.</p>
      <p>Después del vencimiento tendrás <b>5 días de tolerancia</b> antes de que tu cuenta sea suspendida.</p>
      <p style="margin:24px 0">
        <a href="${APP_URL}/admin" style="background:#E8552A;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:700;">
          Renovar mi plan →
        </a>
      </p>
      <p style="color:#999;font-size:12px">Equipo Salur</p>
    </div>
  `;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Authorization": `Bearer ${resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: "Salur <noreply@salur.app>", to: email, subject, html }),
  });
  return res.ok;
}
