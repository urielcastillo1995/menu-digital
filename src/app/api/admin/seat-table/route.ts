import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { canAccess } from "@/lib/permissions";
import { seatReservedSession } from "@/lib/data";

// Seat a reserved table when the party arrives: its held order goes to the kitchen.
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || session.restaurantId === null) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!canAccess(session.role, session.permissions, "caja")) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { sessionId } = (await req.json()) as { sessionId?: string };
  if (!sessionId) return NextResponse.json({ error: "missing_fields" }, { status: 400 });

  const ts = await seatReservedSession(sessionId);
  if (!ts) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ ok: true, status: ts.status });
}
