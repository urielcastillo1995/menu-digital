"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Role } from "@/lib/types";
import { SECTIONS, canAccess } from "@/lib/permissions";

interface Branch { id: string; name: string; slug: string; }

export default function AdminShell({
  role, permissions, name, restaurantName, slug, active, children,
}: {
  role: Role;
  permissions?: string[];
  name: string;
  restaurantName?: string;
  slug?: string;
  active: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const items = SECTIONS.filter((n) => canAccess(role, permissions, n.key));
  const [live, setLive] = useState<boolean | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [showBranches, setShowBranches] = useState(false);

  useEffect(() => {
    fetch("/api/health").then((r) => r.json()).then((d) => setLive(Boolean(d.supabase))).catch(() => {});
    fetch("/api/admin/branches").then((r) => r.json()).then((d) => setBranches(d.branches ?? [])).catch(() => {});
  }, []);

  async function logout() {
    await fetch("/api/auth", { method: "DELETE" });
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#f4f2ee] text-neutral-900">
      {/* Top bar */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b bg-white px-4 py-3">
        <div className="flex items-center gap-2">
          <Link href="/admin" className="font-black">🍽️ Salur</Link>
          {restaurantName && (
            <div className="relative">
              <button
                onClick={() => setShowBranches((v) => !v)}
                className="hidden items-center gap-1 rounded-lg px-2 py-1 text-sm text-neutral-500 hover:bg-neutral-50 sm:flex"
              >
                {restaurantName}
                {branches.length > 1 && <span className="text-[10px] text-neutral-400">▾</span>}
              </button>
              {showBranches && branches.length > 1 && (
                <div className="absolute left-0 top-full z-50 mt-1 min-w-[220px] overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-lg">
                  <p className="px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-neutral-400">Sucursales</p>
                  {branches.map((b) => (
                    <button
                      key={b.id}
                      className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-neutral-50"
                      onClick={async () => {
                        setShowBranches(false);
                        if (b.slug === slug) return;
                        await fetch("/api/admin/switch-branch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ restaurantId: b.id }) });
                        window.location.href = "/admin";
                      }}
                    >
                      <span className={b.slug === slug ? "text-orange-500" : "text-neutral-300"}>●</span>
                      <span className="flex-1 text-left">{b.name}</span>
                      {b.slug === slug && <span className="text-[10px] text-orange-400">actual</span>}
                    </button>
                  ))}
                  <div className="border-t border-neutral-100 p-2">
                    <a href="/admin/sucursales" className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-neutral-500 hover:bg-neutral-50">
                      🏢 Ver todas las sucursales
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
        <div className="flex items-center gap-3 text-sm">
          {live !== null && (
            <span
              className={`hidden rounded-full px-2 py-0.5 text-[11px] font-medium sm:inline ${live ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
              title={live ? "Conectado a Supabase" : "Modo demo — datos en memoria"}
            >
              {live ? "● Supabase" : "● Demo"}
            </span>
          )}
          {slug && (
            <Link href={`/r/${slug}`} target="_blank" className="rounded-full border border-neutral-200 px-3 py-1 text-xs">
              Ver menú ↗
            </Link>
          )}
          <span className="text-neutral-500">{name} · {role === "STAFF" ? "Staff" : "Admin"}</span>
          <button onClick={logout} className="text-neutral-400 hover:text-neutral-700">Salir</button>
        </div>
      </header>

      <div className="mx-auto flex max-w-6xl gap-5 p-4">
        {/* Sidebar */}
        <nav className="hidden w-48 shrink-0 sm:block">
          <ul className="space-y-1">
            {items.map((n) => (
              <li key={n.href}>
                <Link
                  href={n.href}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm ${
                    active === n.href ? "bg-[#E8552A] text-white" : "text-neutral-600 hover:bg-white"
                  }`}
                >
                  <span>{n.icon}</span> {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Content */}
        <main className="min-w-0 flex-1">{children}</main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-20 flex justify-around border-t bg-white py-1.5 sm:hidden">
        {items.slice(0, 5).map((n) => (
          <Link key={n.href} href={n.href} className={`flex flex-col items-center px-2 py-1 text-[10px] ${active === n.href ? "text-[#E8552A]" : "text-neutral-500"}`}>
            <span className="text-lg">{n.icon}</span>
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
