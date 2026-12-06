import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { flags } from "@/lib/env";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://menudigital-teal-psi.vercel.app";

async function auth() {
  try { return await requireSession(["SUPER_ADMIN"]); } catch { return null; }
}

function normalizePhone(phone: string): string {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 10) digits = "52" + digits;
  return digits;
}

export async function POST(req: NextRequest) {
  if (!await auth()) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { restaurantId, phone, ownerName, restaurantName, daysLeft, expiryDate } =
    (await req.json()) as {
      restaurantId: string;
      phone: string;
      ownerName: string;
      restaurantName: string;
      daysLeft: number;
      expiryDate: string;
    };

  if (!phone) return NextResponse.json({ error: "Sin número de teléfono registrado" }, { status: 400 });

  const normalizedPhone = normalizePhone(phone);
  if (normalizedPhone.length < 10) {
    return NextResponse.json({ error: "Número de teléfono inválido" }, { status: 400 });
  }

  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_WHATSAPP_FROM ?? "whatsapp:+17372508034";

  if (!sid || !token) {
    return NextResponse.json({ error: "Twilio no configurado (TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN)" }, { status: 500 });
  }

  const body = daysLeft <= 0
    ? `⚠️ Hola ${ownerName}, tu suscripción de *${restaurantName}* ya venció. Tienes 5 días de tolerancia para renovar antes de que tu cuenta sea suspendida.\n\nRenueva en: ${APP_URL}/admin\n\n— Equipo Salur`
    : daysLeft === 1
    ? `⚠️ Hola ${ownerName}, tu suscripción de *${restaurantName}* vence *mañana* (${expiryDate}).\n\nRenueva en: ${APP_URL}/admin\n\n— Equipo Salur`
    : `🔔 Hola ${ownerName}, tu suscripción de *${restaurantName}* vence en *${daysLeft} días* (${expiryDate}).\n\nPara mantener tu menú activo, renueva tu plan.\n\n${APP_URL}/admin\n\n— Equipo Salur`;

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
        To: `whatsapp:+${normalizedPhone}`,
        Body: body,
      }),
    }
  );

  if (!res.ok) {
    const err = await res.json() as { message?: string; code?: number };
    return NextResponse.json({ error: err.message ?? "Error de Twilio", code: err.code }, { status: 502 });
  }

  // Log to Supabase if available
  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    admin?.from("notifications_log").insert({
      restaurant_id: restaurantId,
      channel: "whatsapp",
      sent_at: new Date().toISOString(),
    }).then(() => {});
  }

  return NextResponse.json({ ok: true });
}
