import { NextRequest, NextResponse } from "next/server";
import { getSession, setSession } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || session.role === "SUPER_ADMIN") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { restaurantId } = await req.json();
  if (!restaurantId) return NextResponse.json({ error: "restaurantId requerido" }, { status: 400 });

  // Verificar que esta sucursal pertenece al mismo owner
  const admin = await getSupabaseAdmin();
  const currentOwnerId = await getOwnerId(session.restaurantId);
  const targetOwnerId = await getOwnerId(restaurantId);

  if (!currentOwnerId || currentOwnerId !== targetOwnerId) {
    return NextResponse.json({ error: "unauthorized" }, { status: 403 });
  }

  const { data: restaurant } = await admin!.from("restaurants").select("id, slug").eq("id", restaurantId).single();
  if (!restaurant) return NextResponse.json({ error: "sucursal no encontrada" }, { status: 404 });

  await setSession({ ...session, restaurantId: restaurant.id, restaurantSlug: restaurant.slug });
  return NextResponse.json({ ok: true });
}

async function getOwnerId(restaurantId: string | null): Promise<string | null> {
  if (!restaurantId) return null;
  const admin = await getSupabaseAdmin();
  const { data } = await admin!.from("restaurants").select("owner_id").eq("id", restaurantId).single();
  return data?.owner_id ?? restaurantId;
}
