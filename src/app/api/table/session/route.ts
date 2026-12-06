import { NextRequest, NextResponse } from "next/server";
import {
  getRestaurantBySlug, getOpenTableSession, getTableSessionById,
  createTableSession, joinTableSession, updateTableParticipant, finalizeTableSession,
  closeTableSession,
} from "@/lib/data";
import type { TableItem, TableParticipant } from "@/lib/types";

export const runtime = "nodejs";

function pid() {
  return `pt_${Math.random().toString(36).slice(2, 10)}`;
}

// Poll a session, or look up the open session for a table.
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const sessionId = sp.get("sessionId");
  if (sessionId) {
    const session = await getTableSessionById(sessionId);
    return NextResponse.json({ session });
  }
  const slug = sp.get("slug");
  const mesa = sp.get("mesa");
  if (slug && mesa) {
    const r = await getRestaurantBySlug(slug);
    if (!r) return NextResponse.json({ session: null });
    const session = await getOpenTableSession(r.id, mesa);
    return NextResponse.json({ session });
  }
  return NextResponse.json({ error: "bad request" }, { status: 400 });
}

interface Body {
  action: "join" | "update" | "finalize" | "close";
  slug?: string;
  mesa?: string;
  name?: string;
  partySize?: number;
  sessionId?: string;
  participantId?: string;
  items?: TableItem[];
  ready?: boolean;
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as Body;

  if (body.action === "join") {
    const { slug, mesa, name } = body;
    if (!slug || !mesa) return NextResponse.json({ error: "bad request" }, { status: 400 });
    const r = await getRestaurantBySlug(slug);
    if (!r) return NextResponse.json({ error: "not found" }, { status: 404 });

    const participant: TableParticipant = {
      id: pid(),
      name: (name ?? "").trim() || "Invitado",
      items: [],
      ready: false,
      joinedAt: new Date().toISOString(),
    };

    const existing = await getOpenTableSession(r.id, mesa);
    let session;
    if (existing && (existing.status === "open" || existing.status === "reserved")) {
      // Join the live table (or the reserved one, so companions can order early).
      session = await joinTableSession(existing.id, participant);
    } else if (existing && existing.status === "ordered") {
      // Table already sent its order; start a fresh round.
      session = await createTableSession(r.id, mesa, Math.max(1, Number(body.partySize) || 1), participant);
    } else {
      session = await createTableSession(r.id, mesa, Math.max(1, Number(body.partySize) || 1), participant);
    }
    return NextResponse.json({ sessionId: session!.id, participantId: participant.id, session });
  }

  if (body.action === "update") {
    const { sessionId, participantId } = body;
    if (!sessionId || !participantId) return NextResponse.json({ error: "bad request" }, { status: 400 });
    const patch: Partial<Pick<TableParticipant, "items" | "ready" | "name">> = {};
    if (body.items !== undefined) patch.items = body.items;
    if (body.ready !== undefined) patch.ready = body.ready;
    if (body.name !== undefined) patch.name = body.name;
    const session = await updateTableParticipant(sessionId, participantId, patch);
    return NextResponse.json({ session });
  }

  if (body.action === "finalize") {
    if (!body.sessionId) return NextResponse.json({ error: "bad request" }, { status: 400 });
    const session = await finalizeTableSession(body.sessionId);
    return NextResponse.json({ session });
  }

  if (body.action === "close") {
    if (!body.sessionId) return NextResponse.json({ error: "bad request" }, { status: 400 });
    const session = await closeTableSession(body.sessionId);
    return NextResponse.json({ session });
  }

  return NextResponse.json({ error: "unknown action" }, { status: 400 });
}
