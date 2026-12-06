import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { canAccess } from "@/lib/permissions";
import { getOrder, openTableFromOrder } from "@/lib/data";

// Caja opens a table for a "comer aquí" reservation: the pre-order becomes the
// table's first round and the kitchen receives it. Only staff with Caja access.
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || session.restaurantId === null) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!canAccess(session.role, session.permissions, "caja")) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { orderId, mesaLabel, mode } = (await req.json()) as { orderId?: string; mesaLabel?: string; mode?: "seat" | "reserve" };
  if (!orderId || !mesaLabel?.trim()) return NextResponse.json({ error: "missing_fields" }, { status: 400 });

  const order = await getOrder(orderId);
  if (!order) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const ts = await openTableFromOrder(order, mesaLabel.trim(), mode === "reserve" ? "reserve" : "seat");
  return NextResponse.json({ ok: true, sessionId: ts.id, mesa: ts.mesa, status: ts.status });
}
