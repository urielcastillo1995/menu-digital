import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { getActiveTableSessions, closeTableSession, resolveRestaurantId, getTables } from "@/lib/data";

async function guard() {
  const session = await getSession();
  if (!session || session.restaurantId === null) return null;
  return session;
}

// List active (not closed) table sessions for this restaurant.
export async function GET() {
  const session = await guard();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  const [sessions, tables] = await Promise.all([
    getActiveTableSessions(restaurantId),
    getTables(restaurantId),
  ]);
  // Show every active table. Use the created table's name when it matches,
  // otherwise fall back to "Mesa <n>" so any table in use still appears.
  const labelByMesa = new Map(tables.map((t) => [t.label.match(/\d+/)?.[0] ?? t.code, t.label]));
  const occupied = new Set(sessions.map((s) => s.mesa));
  return NextResponse.json({
    sessions: sessions.map((s) => ({
      id: s.id, mesa: s.mesa,
      label: labelByMesa.get(s.mesa) ?? (/^\d+$/.test(s.mesa) ? `Mesa ${s.mesa}` : s.mesa),
      partySize: s.partySize, status: s.status,
      arrivalTime: s.arrivalTime ?? null,
      orderId: s.orderId ?? null,
      people: s.participants.length,
      rounds: s.orderIds.length,
      hasItems: s.participants.some((p) => p.items.length > 0) || s.history.length > 0,
      createdAt: s.createdAt,
    })),
    // All configured tables + whether each is currently occupied/reserved.
    tables: tables.map((t) => {
      const mesaId = t.label.match(/\d+/)?.[0] ?? t.code;
      return { id: t.id, label: t.label, mesa: mesaId, occupied: occupied.has(mesaId), room: t.room ?? "Principal" };
    }),
  });
}

// Close / free a table session so the QR starts fresh for the next group.
export async function POST(req: NextRequest) {
  const session = await guard();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { sessionId, phone, paymentMethod } = (await req.json()) as { sessionId: string; phone?: string | null; paymentMethod?: string };
  if (!sessionId) return NextResponse.json({ error: "bad request" }, { status: 400 });

  // Update payment_method on the session's orders
  if (paymentMethod) {
    try {
      const { getSupabaseAdmin } = await import("@/lib/supabase/server");
      const { flags } = await import("@/lib/env");
      if (flags.supabase) {
        const db = getSupabaseAdmin();
        if (db) {
          // Get session mesa to find related orders
          // Orders store table_label as "Mesa 101" or "Mesa 101 · Ronda N"
          // but ts.mesa is the numeric id "101" — use like to match both.
          const { data: ts } = await db.from("table_sessions").select("mesa, restaurant_id, order_ids").eq("id", sessionId).maybeSingle();
          if (ts) {
            const today = new Date(); today.setHours(0, 0, 0, 0);
            // Match by order_ids first (most precise)
            if (ts.order_ids?.length) {
              await db.from("orders")
                .update({ payment_method: paymentMethod })
                .in("id", ts.order_ids);
            } else {
              // Fallback: match by table_label prefix
              await db.from("orders")
                .update({ payment_method: paymentMethod })
                .eq("restaurant_id", ts.restaurant_id)
                .like("table_label", `Mesa ${ts.mesa}%`)
                .gte("created_at", today.toISOString());
            }
          }
        }
      }
    } catch { /* non-fatal */ }
  }

  const tableSession = await closeTableSession(sessionId);

  // Award loyalty stamp for dine-in when cashier provides customer phone
  if (phone && tableSession) {
    try {
      const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
      const { awardStamp } = await import("@/lib/loyalty");
      // Compute bill total from closed orders
      const { getSupabaseAdmin } = await import("@/lib/supabase/server");
      const { flags } = await import("@/lib/env");
      let total = 0;
      if (flags.supabase && tableSession.orderIds?.length) {
        const db = getSupabaseAdmin();
        if (db) {
          const { data } = await db.from("orders").select("total").in("id", tableSession.orderIds);
          total = (data ?? []).reduce((s: number, o: { total: number }) => s + Number(o.total), 0);
        }
      }
      if (total > 0) {
        await awardStamp({ restaurantId, phone, orderId: sessionId, orderTotal: total });
      }
    } catch { /* loyalty errors never block table ops */ }
  }

  return NextResponse.json({ ok: true });
}
