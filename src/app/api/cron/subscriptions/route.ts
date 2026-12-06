/**
 * Cron endpoint: runs daily to handle subscription lifecycle.
 *
 * Triggered by Vercel Cron (see vercel.json) or any external scheduler.
 * Secret: requires CRON_SECRET header to prevent unauthorized calls.
 *
 * Actions:
 * 1. Warn: notify restaurant owners via email + WhatsApp 3 days before expiry
 * 2. Limited: set status="limited" within 5-day grace period
 * 3. Suspend: set active=false after 5-day grace period
 *
 * WhatsApp providers (uses whichever env vars are set):
 *   - Twilio: TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN + TWILIO_WHATSAPP_FROM
 *   - Meta Cloud API: META_WHATSAPP_TOKEN + META_WHATSAPP_PHONE_NUMBER_ID
 *
 * Email provider:
 *   - Resend: RESEND_API_KEY
 *
 * Phone number pulled from restaurants.phone. If missing, WhatsApp is skipped.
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
  const results = { warned: 0, suspended: 0, emailsSent: 0, whatsappSent: 0, errors: [] as string[] };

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

    // === Warn: 3 days before expiry ===
    if (daysLeft >= 0 && daysLeft <= WARN_DAYS) {
      const [staffResult, restaurantResult] = await Promise.all([
        admin
          .from("staff")
          .select("email, name")
          .eq("restaurant_id", sub.restaurant_id)
          .eq("role", "RESTAURANT_ADMIN")
          .limit(1)
          .maybeSingle(),
        admin
          .from("restaurants")
          .select("name, phone")
          .eq("id", sub.restaurant_id)
          .maybeSingle(),
      ]);

      const staff = staffResult.data;
      const restaurant = restaurantResult.data;
      if (!staff) continue;

      const ctx = {
        name: staff.name,
        email: staff.email,
        phone: restaurant?.phone ?? null,
        restaurantName: restaurant?.name ?? "tu restaurante",
        daysLeft,
        expiryDate: expiry.toLocaleDateString("es-MX"),
      };

      const [emailOk, waOk] = await Promise.allSettled([
        sendEmail(ctx),
        sendWhatsApp(ctx),
      ]);

      if (emailOk.status === "fulfilled" && emailOk.value) results.emailsSent++;
      if (waOk.status === "fulfilled" && waOk.value) results.whatsappSent++;
      results.warned++;
    }
  }

  return NextResponse.json({
    ok: true,
    runAt: now.toISOString(),
    ...results,
  });
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

interface NotifyCtx {
  name: string;
  email: string;
  phone: string | null;
  restaurantName: string;
  daysLeft: number;
  expiryDate: string;
}

function normalizePhone(phone: string): string {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 10) digits = "52" + digits; // default MX country code
  return digits;
}

// ─── Email (Resend) ───────────────────────────────────────────────────────────

async function sendEmail({ email, name, restaurantName, daysLeft, expiryDate }: NotifyCtx): Promise<boolean> {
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

// ─── WhatsApp ─────────────────────────────────────────────────────────────────

async function sendWhatsApp(ctx: NotifyCtx): Promise<boolean> {
  if (!ctx.phone) {
    console.log(`[CRON:whatsapp] Sin teléfono — ${ctx.restaurantName}`);
    return false;
  }

  const phone = normalizePhone(ctx.phone);
  if (phone.length < 10) {
    console.log(`[CRON:whatsapp] Teléfono inválido: ${ctx.phone}`);
    return false;
  }

  // Try Twilio first, then Meta Cloud API
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    return sendWhatsAppTwilio(phone, ctx);
  }
  if (process.env.META_WHATSAPP_TOKEN && process.env.META_WHATSAPP_PHONE_NUMBER_ID) {
    return sendWhatsAppMeta(phone, ctx);
  }

  console.log(`[CRON:whatsapp] Sin credenciales (TWILIO_* o META_WHATSAPP_*) — ${ctx.restaurantName} → ${phone}`);
  return false;
}

async function sendWhatsAppTwilio(phone: string, { name, restaurantName, daysLeft, expiryDate }: NotifyCtx): Promise<boolean> {
  const sid = process.env.TWILIO_ACCOUNT_SID!;
  const token = process.env.TWILIO_AUTH_TOKEN!;
  const from = process.env.TWILIO_WHATSAPP_FROM ?? "whatsapp:+14155238886"; // Twilio sandbox default

  const body = daysLeft <= 1
    ? `⚠️ Hola ${name}, tu suscripción de *${restaurantName}* vence *mañana* (${expiryDate}).\n\nRenueva en: ${APP_URL}/admin\n\nTienes 5 días de tolerancia después del vencimiento. — Equipo Salur`
    : `🔔 Hola ${name}, tu suscripción de *${restaurantName}* vence en *${daysLeft} días* (${expiryDate}).\n\nRenueva en: ${APP_URL}/admin\n\n— Equipo Salur`;

  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
    {
      method: "POST",
      headers: {
        "Authorization": "Basic " + Buffer.from(`${sid}:${token}`).toString("base64"),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        From: from,
        To: `whatsapp:+${phone}`,
        Body: body,
      }),
    }
  );
  if (!res.ok) {
    const err = await res.text();
    console.error(`[CRON:whatsapp:twilio] Error ${res.status}: ${err}`);
  }
  return res.ok;
}

async function sendWhatsAppMeta(phone: string, { name, restaurantName, daysLeft, expiryDate }: NotifyCtx): Promise<boolean> {
  const token = process.env.META_WHATSAPP_TOKEN!;
  const phoneNumberId = process.env.META_WHATSAPP_PHONE_NUMBER_ID!;

  // Uses a free-form text message (requires 24h conversation window open,
  // or a pre-approved template for first contact).
  // For production, use a registered template via template.name.
  const body = daysLeft <= 1
    ? `⚠️ Hola ${name}, tu suscripción de *${restaurantName}* vence *mañana* (${expiryDate}). Renueva en: ${APP_URL}/admin. Tienes 5 días de tolerancia. — Equipo Salur`
    : `🔔 Hola ${name}, tu suscripción de *${restaurantName}* vence en *${daysLeft} días* (${expiryDate}). Renueva en: ${APP_URL}/admin. — Equipo Salur`;

  const res = await fetch(
    `https://graph.facebook.com/v19.0/${phoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: phone,
        type: "text",
        text: { body },
      }),
    }
  );
  if (!res.ok) {
    const err = await res.text();
    console.error(`[CRON:whatsapp:meta] Error ${res.status}: ${err}`);
  }
  return res.ok;
}
