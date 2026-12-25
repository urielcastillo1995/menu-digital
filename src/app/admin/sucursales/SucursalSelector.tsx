"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Restaurant } from "@/lib/types";

export default function SucursalSelector({ branches, currentId }: { branches: Restaurant[]; currentId: string }) {
  const router = useRouter();
  const [switching, setSwitching] = useState<string | null>(null);

  async function switchTo(restaurantId: string) {
    if (restaurantId === currentId) { router.push("/admin"); return; }
    setSwitching(restaurantId);
    await fetch("/api/admin/switch-branch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restaurantId }),
    });
    router.push("/admin");
    router.refresh();
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {branches.map((b) => {
        const isCurrent = b.id === currentId;
        const isLoading = switching === b.id;
        return (
          <button
            key={b.id}
            onClick={() => switchTo(b.id)}
            disabled={!!switching}
            className={`group relative flex flex-col gap-3 rounded-2xl border-2 p-5 text-left transition disabled:opacity-60 ${
              isCurrent ? "border-orange-400 bg-orange-50" : "border-neutral-200 bg-white hover:border-orange-300 hover:shadow-md"
            }`}
          >
            {/* Banner preview */}
            <div className="h-20 w-full overflow-hidden rounded-xl bg-neutral-200" style={{ background: (b.brand as any)?.menuBg ?? "#1a1a1a" }}>
              {b.brand?.logoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={b.brand.logoUrl} alt={b.name} className="h-full w-full object-contain p-2" />
              )}
            </div>

            <div className="flex-1">
              <p className="font-bold text-neutral-800">{b.name}</p>
              <p className="text-xs text-neutral-400">/r/{b.slug}</p>
              {b.address && <p className="mt-1 text-xs text-neutral-500">{b.address}</p>}
            </div>

            <div className="flex items-center justify-between">
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${b.active ? "bg-emerald-100 text-emerald-700" : "bg-neutral-100 text-neutral-500"}`}>
                {b.active ? "Activa" : "Inactiva"}
              </span>
              {isCurrent ? (
                <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-600">ADMINISTRANDO</span>
              ) : (
                <span className="text-xs text-neutral-400 group-hover:text-orange-500">
                  {isLoading ? "Cambiando…" : "Administrar →"}
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
