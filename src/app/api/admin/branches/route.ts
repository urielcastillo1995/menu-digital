import { requireAccess } from "@/lib/admin-auth";
import { getBranches, createBranch, resolveRestaurantId } from "@/lib/data";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await requireAccess("brand");
  if (await isBranchesBlocked(session)) return NextResponse.json({ branches: [] });
  const ownerId = await getOwnerId(session);
  if (!ownerId) return NextResponse.json({ branches: [] });
  const branches = await getBranches(ownerId);
  return NextResponse.json({ branches });
}

export async function POST(req: Request) {
  const session = await requireAccess("brand");
  if (await isBranchesBlocked(session)) return NextResponse.json({ error: "Función no disponible" }, { status: 403 });
  const ownerId = await getOwnerId(session);
  if (!ownerId) return NextResponse.json({ error: "sin owner" }, { status: 400 });

  const { name, slug, baseCurrency } = await req.json();
  if (!name || !slug) return NextResponse.json({ error: "nombre y slug requeridos" }, { status: 400 });

  // Verificar que el slug no esté en uso
  const admin = await getSupabaseAdmin();
  const { data: existing } = await admin!.from("restaurants").select("id").eq("slug", slug).single();
  if (existing) return NextResponse.json({ error: "El identificador ya está en uso" }, { status: 409 });

  const branch = await createBranch(ownerId, name, slug, baseCurrency ?? "MXN");
  if (!branch) return NextResponse.json({ error: "Error al crear sucursal" }, { status: 500 });

  return NextResponse.json({ branch });
}

export async function DELETE(req: Request) {
  const session = await requireAccess("brand");
  const { restaurantId } = await req.json();
  if (!restaurantId) return NextResponse.json({ error: "restaurantId requerido" }, { status: 400 });

  const ownerId = await getOwnerId(session);
  if (!ownerId) return NextResponse.json({ error: "unauthorized" }, { status: 403 });

  // Verificar que la sucursal a eliminar pertenece al mismo owner
  const admin = await getSupabaseAdmin();
  const { data: target } = await admin!.from("restaurants").select("id, owner_id").eq("id", restaurantId).single();
  if (!target) return NextResponse.json({ error: "sucursal no encontrada" }, { status: 404 });

  const targetOwner = target.owner_id ?? restaurantId;
  if (targetOwner !== ownerId) return NextResponse.json({ error: "unauthorized" }, { status: 403 });

  // No permitir eliminar la sucursal activa de la sesión actual
  const currentId = await resolveRestaurantId(session);
  if (restaurantId === currentId) return NextResponse.json({ error: "No puedes eliminar la sucursal que estás administrando" }, { status: 400 });

  await admin!.from("restaurants").delete().eq("id", restaurantId);
  return NextResponse.json({ ok: true });
}

async function isBranchesBlocked(session: Awaited<ReturnType<typeof requireAccess>>): Promise<boolean> {
  const rid = await resolveRestaurantId(session);
  if (!rid) return false;
  const admin = await getSupabaseAdmin();
  const { data } = await admin!.from("restaurants").select("blocked_features").eq("id", rid).single();
  return (data?.blocked_features ?? []).includes("branches");
}

async function getOwnerId(session: Awaited<ReturnType<typeof requireAccess>>): Promise<string | null> {
  const rid = await resolveRestaurantId(session);
  if (!rid) return null;
  const admin = await getSupabaseAdmin();
  const { data } = await admin!.from("restaurants").select("owner_id").eq("id", rid).single();
  return data?.owner_id ?? rid; // Si no tiene owner_id, usa su propio id como owner
}
