import { requireAccess } from "@/lib/admin-auth";
import { getBranches, resolveRestaurantId } from "@/lib/data";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import SucursalSelector from "./SucursalSelector";
import AdminShell from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function SucursalesPage() {
  const session = await requireAccess("brand");
  const currentId = await resolveRestaurantId(session);

  // Obtener owner_id del restaurante actual
  const admin = await getSupabaseAdmin();
  const { data: current } = await admin!.from("restaurants").select("owner_id, name").eq("id", currentId!).single();
  const ownerId = current?.owner_id ?? currentId!;

  const branches = await getBranches(ownerId);

  return (
    <AdminShell role={session.role} permissions={session.permissions} name={session.name} restaurantName={current?.name} slug={session.restaurantSlug ?? undefined} active="/admin/brand">
      <div className="mb-6">
        <h1 className="text-2xl font-black text-neutral-800">Mis sucursales</h1>
        <p className="text-sm text-neutral-400">Selecciona una sucursal para administrarla</p>
      </div>
      <SucursalSelector branches={branches} currentId={currentId ?? ""} />
    </AdminShell>
  );
}
