import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { canAccess } from "@/lib/permissions";
import { resolveRestaurantId } from "@/lib/data";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import type { CancelRequest, TableItem } from "@/lib/types";

// POST: waiter creates a cancel request
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || session.restaurantId === null) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!canAccess(session.role, session.permissions, "waiter")) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  const { sessionId, productId, productName, forName, qty = 1 } = (await req.json()) as {
    sessionId: string; productId: string; productName: string; forName: string; qty?: number;
  };

  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ error: "db" }, { status: 500 });

  const { data: ts } = await db.from("table_sessions").select("cancel_requests, restaurant_id").eq("id", sessionId).single();
  if (!ts || ts.restaurant_id !== restaurantId) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const existing: CancelRequest[] = (ts.cancel_requests ?? []) as CancelRequest[];
  const newRequest: CancelRequest = {
    id: `cr_${Date.now().toString(36)}`,
    productId,
    productName,
    forName,
    qty,
    requestedBy: session.name ?? "Mesero",
    requestedAt: new Date().toISOString(),
    status: "pending",
  };

  await db.from("table_sessions").update({ cancel_requests: [...existing, newRequest] }).eq("id", sessionId);
  return NextResponse.json({ ok: true, requestId: newRequest.id });
}

// PATCH: caja approves or rejects a cancel request
export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!session || session.restaurantId === null) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!canAccess(session.role, session.permissions, "caja")) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  const { sessionId, requestId, action } = (await req.json()) as {
    sessionId: string; requestId: string; action: "approve" | "reject";
  };

  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ error: "db" }, { status: 500 });

  const { data: ts } = await db.from("table_sessions").select("cancel_requests, history, order_ids, restaurant_id").eq("id", sessionId).single();
  if (!ts || ts.restaurant_id !== restaurantId) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const requests: CancelRequest[] = (ts.cancel_requests ?? []) as CancelRequest[];
  const request = requests.find((r) => r.id === requestId);
  if (!request || request.status !== "pending") return NextResponse.json({ error: "not_found" }, { status: 404 });

  const updatedRequests = requests.map((r) =>
    r.id === requestId ? { ...r, status: action === "approve" ? "approved" : "rejected" } : r
  );

  if (action === "approve") {
    // Remove item from history
    const history: TableItem[] = (ts.history ?? []) as TableItem[];
    let removed = 0;
    const newHistory: TableItem[] = [];
    for (const item of history) {
      if (item.productId === request.productId && (item.forName ?? "") === (request.forName ?? "") && removed < request.qty) {
        removed++;
        if (item.qty > 1) newHistory.push({ ...item, qty: item.qty - 1 });
      } else {
        newHistory.push(item);
      }
    }

    await db.from("table_sessions").update({ cancel_requests: updatedRequests, history: newHistory }).eq("id", sessionId);

    // Update linked orders
    const orderIds: string[] = (ts.order_ids ?? []) as string[];
    for (const oid of orderIds) {
      const { data: order } = await db.from("orders").select("items, subtotal, total").eq("id", oid).single();
      if (!order?.items) continue;
      const items = order.items as { productId: string; qty: number; unitPrice: number }[];
      let found = false;
      const newItems = items.map((it) => {
        if (!found && it.productId === request.productId) {
          found = true;
          return it.qty <= request.qty ? null : { ...it, qty: it.qty - request.qty };
        }
        return it;
      }).filter(Boolean);
      if (found) {
        const newSubtotal = newItems.reduce((s, i) => s + (i as { qty: number; unitPrice: number }).qty * (i as { qty: number; unitPrice: number }).unitPrice, 0);
        await db.from("orders").update({ items: newItems, subtotal: newSubtotal, total: newSubtotal }).eq("id", oid);
        break;
      }
    }
  } else {
    await db.from("table_sessions").update({ cancel_requests: updatedRequests }).eq("id", sessionId);
  }

  return NextResponse.json({ ok: true });
}
