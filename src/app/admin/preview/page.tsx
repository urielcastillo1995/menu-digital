import Link from "next/link";
import { requireAccess } from "@/lib/admin-auth";
import { getActiveRestaurant, getRestaurants } from "@/lib/data";
import AdminShell from "@/components/admin/AdminShell";

export default async function PreviewPage() {
  const session = await requireAccess("preview");
  const restaurants = await getRestaurants();
  const r = (await getActiveRestaurant(session)) ?? restaurants[0];
  const menuUrl = `/r/${r.slug}`;

  return (
    <AdminShell role={session.role} permissions={session.permissions} name={session.name} restaurantName={r.name} slug={r.slug} active="/admin/preview">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Vista previa</h1>
        <Link href={menuUrl} target="_blank" className="rounded-full border border-neutral-300 px-4 py-1.5 text-sm">
          Abrir en pestaña ↗
        </Link>
      </div>
      <p className="mb-4 text-sm text-neutral-500">Así ve tu menú el comensal. Los cambios que guardas en Menú y Marca se reflejan aquí al recargar.</p>

      <div className="flex justify-center">
        {/* Phone frame */}
        <div className="rounded-[2.5rem] border-[10px] border-neutral-900 bg-neutral-900 shadow-xl" style={{ width: 390, maxWidth: "100%" }}>
          <div className="overflow-hidden rounded-[2rem] bg-white">
            <iframe
              src={menuUrl}
              title="Vista previa del menú"
              className="h-[780px] w-full"
            />
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
