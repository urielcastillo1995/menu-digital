import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { canAccess } from "@/lib/permissions";
import { getActiveRestaurant, getActiveTableSessions, getTables } from "@/lib/data";
import type { TableItem } from "@/lib/types";

// Full bill detail for one table (cashier view). Grouped by who each dish is
// FOR, across every sent round + the current unsent items — same split the
// diner sees when asking for the bill.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || session.restaurantId === null) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!canAccess(session.role, session.permissions, "caja")) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { id } = await params;
  const restaurant = await getActiveRestaurant(session);
  if (!restaurant) return NextResponse.json({ error: "no_restaurant" }, { status: 404 });

  const [sessions, tables] = await Promise.all([
    getActiveTableSessions(restaurant.id),
    getTables(restaurant.id),
  ]);
  const ts = sessions.find((s) => s.id === id);
  if (!ts) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const labelByMesa = new Map(tables.map((t) => [t.label.match(/\d+/)?.[0] ?? t.code, t.label]));
  const label = labelByMesa.get(ts.mesa) ?? (/^\d+$/.test(ts.mesa) ? `Mesa ${ts.mesa}` : ts.mesa);

  // Group lines by eater (forName || participant name).
  const groups = new Map<string, { subtotal: number; lines: { name: string; qty: number; unitPrice: number; notes?: string }[] }>();
  const push = (eater: string, it: TableItem) => {
    const g = groups.get(eater) ?? { subtotal: 0, lines: [] };
    g.subtotal += it.unitPrice * it.qty;
    g.lines.push({ name: it.name, qty: it.qty, unitPrice: it.unitPrice, notes: it.notes });
    groups.set(eater, g);
  };
  for (const it of ts.history ?? []) push(it.forName?.trim() || "Mesa", it);
  for (const p of ts.participants) for (const it of p.items) push(it.forName?.trim() || p.name, it);

  const people = Array.from(groups.entries()).map(([eater, g]) => ({ eater, subtotal: g.subtotal, lines: g.lines }));
  const total = people.reduce((s, g) => s + g.subtotal, 0);

  // Try to find customer phone from any order placed at this table
  let customerPhone: string | null = null;
  if (ts.orderIds?.length) {
    try {
      const { getSupabaseAdmin } = await import("@/lib/supabase/server");
      const { flags } = await import("@/lib/env");
      if (flags.supabase) {
        const db = getSupabaseAdmin();
        if (db) {
          const { data } = await db.from("orders").select("customer_phone").in("id", ts.orderIds).not("customer_phone", "is", null).limit(1);
          customerPhone = data?.[0]?.customer_phone ?? null;
        }
      }
    } catch { /* non-critical */ }
  }

  return NextResponse.json({
    table: { id: ts.id, mesa: ts.mesa, label, partySize: ts.partySize, people: ts.participants.length, createdAt: ts.createdAt },
    people,
    total,
    customerPhone,
    restaurant: { name: restaurant.name, phone: restaurant.phone ?? null, slug: restaurant.slug, currency: restaurant.baseCurrency },
  });
}
