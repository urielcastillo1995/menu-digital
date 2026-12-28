import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { flags } from "@/lib/env";
import type { TableItem } from "@/lib/types";

// Public endpoint — no admin auth required.
// ?slug=la-terraza&mesa=101
export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("slug");
  const mesa = req.nextUrl.searchParams.get("mesa");
  if (!slug || !mesa) return NextResponse.json({ error: "missing params" }, { status: 400 });

  if (!flags.supabase) return NextResponse.json({ bill: null, reason: "demo" });

  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ error: "db unavailable" }, { status: 503 });

  // Get restaurant
  const { data: rest } = await db
    .from("restaurants")
    .select("id, name, slug, base_currency, brand")
    .eq("slug", slug)
    .maybeSingle();
  if (!rest) return NextResponse.json({ error: "not_found" }, { status: 404 });

  // Get active table session for this mesa
  const { data: ts } = await db
    .from("table_sessions")
    .select("id, mesa, party_size, history, participants, order_ids, created_at, paid_eaters")
    .eq("restaurant_id", rest.id)
    .eq("mesa", mesa)
    .neq("status", "closed")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!ts) return NextResponse.json({ bill: null, reason: "no_active_session" });

  // Group items by eater
  const groups = new Map<string, { subtotal: number; lines: { name: string; qty: number; unitPrice: number }[] }>();
  const push = (eater: string, it: TableItem) => {
    const g = groups.get(eater) ?? { subtotal: 0, lines: [] };
    g.subtotal += it.unitPrice * it.qty;
    g.lines.push({ name: it.name, qty: it.qty, unitPrice: it.unitPrice });
    groups.set(eater, g);
  };
  for (const it of (ts.history ?? []) as TableItem[]) push((it as TableItem & { forName?: string }).forName?.trim() || "Mesa", it);
  const participants = (ts.participants ?? []) as { name: string; items: (TableItem & { forName?: string })[] }[];
  for (const p of participants) for (const it of p.items) push(it.forName?.trim() || p.name, it);

  const people = Array.from(groups.entries()).map(([eater, g]) => ({ eater, subtotal: g.subtotal, lines: g.lines }));
  const total = people.reduce((s, g) => s + g.subtotal, 0);

  const brand = rest.brand as { transfer?: { bank?: string; clabe?: string; holder?: string }; payments?: { transfer?: boolean; card?: boolean } } | null;

  return NextResponse.json({
    bill: {
      sessionId: ts.id,
      mesa,
      total,
      people,
      paidEaters: (ts.paid_eaters ?? []) as { eater: string; method: string; paidAt: string }[],
      restaurant: {
        name: rest.name,
        slug: rest.slug,
        currency: rest.base_currency ?? "MXN",
        transfer: brand?.transfer ?? null,
        payments: brand?.payments ?? null,
      },
    },
  });
}

// PATCH: mark one eater as paid (called from customer's device via QR)
export async function PATCH(req: NextRequest) {
  const { slug, mesa, eater, method } = await req.json() as { slug: string; mesa: string; eater: string; method: string };
  if (!slug || !mesa || !eater || !method) return NextResponse.json({ error: "missing params" }, { status: 400 });

  if (!flags.supabase) return NextResponse.json({ ok: true });
  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ error: "db unavailable" }, { status: 503 });

  const { data: rest } = await db.from("restaurants").select("id").eq("slug", slug).maybeSingle();
  if (!rest) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const { data: ts } = await db
    .from("table_sessions")
    .select("id, paid_eaters")
    .eq("restaurant_id", rest.id)
    .eq("mesa", mesa)
    .neq("status", "closed")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!ts) return NextResponse.json({ error: "no_active_session" }, { status: 404 });

  const existing = (ts.paid_eaters ?? []) as { eater: string; method: string; paidAt: string }[];
  if (existing.some((e) => e.eater === eater)) return NextResponse.json({ ok: true, already: true });

  const updated = [...existing, { eater, method, paidAt: new Date().toISOString() }];
  await db.from("table_sessions").update({ paid_eaters: updated }).eq("id", ts.id);

  return NextResponse.json({ ok: true });
}
