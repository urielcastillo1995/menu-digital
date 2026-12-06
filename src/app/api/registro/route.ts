import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { setSession } from "@/lib/admin-auth";
import { flags } from "@/lib/env";
import type { PlanId, BillingPeriod } from "@/lib/types";

function slugify(name: string) {
  return name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function genId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function POST(req: NextRequest) {
  const { restaurantName, slug, ownerName, email, password, plan, period } =
    (await req.json()) as {
      restaurantName: string;
      slug: string;
      ownerName: string;
      email: string;
      password: string;
      plan: PlanId;
      period: BillingPeriod;
    };

  // Validaciones básicas
  if (!restaurantName || !slug || !ownerName || !email || !password) {
    return NextResponse.json({ error: "Todos los campos son requeridos." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "La contraseña debe tener al menos 8 caracteres." }, { status: 400 });
  }
  const cleanSlug = slugify(slug);
  if (!cleanSlug) {
    return NextResponse.json({ error: "El nombre del restaurante no es válido." }, { status: 400 });
  }

  if (flags.supabase) {
    const admin = getSupabaseAdmin();
    if (!admin) return NextResponse.json({ error: "Sin conexión a base de datos." }, { status: 500 });

    // Verificar que el slug no esté tomado
    const { data: existing } = await admin.from("restaurants").select("id").eq("slug", cleanSlug).maybeSingle();
    if (existing) {
      return NextResponse.json({ error: "Ese nombre de URL ya está en uso. Elige otro." }, { status: 409 });
    }

    // Verificar que el email no esté registrado
    const { data: existingStaff } = await admin.from("staff").select("id").eq("email", email.toLowerCase()).maybeSingle();
    if (existingStaff) {
      return NextResponse.json({ error: "Ya existe una cuenta con ese correo." }, { status: 409 });
    }

    // Crear restaurante
    const { data: restaurant, error: rErr } = await admin.from("restaurants").insert({
      name: restaurantName,
      slug: cleanSlug,
      plan,
      base_currency: "MXN",
      tip_presets: [0, 10, 15, 20],
      tax_included: true,
      delivery_fee: 0,
      active: true,
      brand: { primaryColor: "#E8552A" },
    }).select().single();

    if (rErr || !restaurant) {
      return NextResponse.json({ error: "Error al crear el restaurante." }, { status: 500 });
    }

    // Crear cuenta de staff (admin del restaurante)
    const { data: staff, error: sErr } = await admin.from("staff").insert({
      restaurant_id: restaurant.id,
      name: ownerName,
      email: email.toLowerCase(),
      password, // En producción real usar bcrypt — pendiente
      role: "RESTAURANT_ADMIN",
      permissions: [],
    }).select().single();

    if (sErr || !staff) {
      // Rollback restaurante
      await admin.from("restaurants").delete().eq("id", restaurant.id);
      return NextResponse.json({ error: "Error al crear la cuenta." }, { status: 500 });
    }

    // Crear suscripción
    const now = new Date();
    const trialEnd = new Date(now);
    trialEnd.setDate(trialEnd.getDate() + 14);
    await admin.from("subscriptions").insert({
      restaurant_id: restaurant.id,
      plan,
      period,
      status: "trialing",
      trial_start: now.toISOString(),
      trial_end: trialEnd.toISOString(),
    });

    // Iniciar sesión automáticamente
    await setSession({
      userId: staff.id,
      name: ownerName,
      email: email.toLowerCase(),
      role: "RESTAURANT_ADMIN",
      restaurantId: restaurant.id,
      restaurantSlug: cleanSlug,
      permissions: [],
    });

    return NextResponse.json({ ok: true, slug: cleanSlug });
  }

  // --- MODO DEMO (sin Supabase) ---
  const demoId = genId("r");
  const staffId = genId("u");

  await setSession({
    userId: staffId,
    name: ownerName,
    email: email.toLowerCase(),
    role: "RESTAURANT_ADMIN",
    restaurantId: demoId,
    restaurantSlug: cleanSlug,
    permissions: [],
  });

  return NextResponse.json({ ok: true, slug: cleanSlug });
}
