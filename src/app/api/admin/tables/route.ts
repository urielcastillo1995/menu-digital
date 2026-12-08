import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { createTable, updateTable, deleteTable, getTables, resolveRestaurantId } from "@/lib/data";
import type { TableShape } from "@/lib/types";

async function guard() {
  const session = await getSession();
  if (!session || session.restaurantId === null) return null;
  return session;
}

// Get all tables with layout info
export async function GET() {
  const session = await guard();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  const tables = await getTables(restaurantId);
  return NextResponse.json({ tables });
}

// Create a table
export async function POST(req: NextRequest) {
  const session = await guard();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json()) as { label?: string; room?: string; shape?: TableShape; capacity?: number; posX?: number; posY?: number };
  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  const table = await createTable(
    restaurantId,
    (body.label ?? "").trim() || "Mesa",
    { room: body.room, shape: body.shape, capacity: body.capacity, posX: body.posX, posY: body.posY },
  );
  return NextResponse.json({ table });
}

// Update a table (label, room, shape, capacity, position)
export async function PATCH(req: NextRequest) {
  const session = await guard();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, ...patch } = (await req.json()) as { id: string; label?: string; room?: string; shape?: TableShape; capacity?: number; posX?: number; posY?: number };
  if (!id) return NextResponse.json({ error: "bad request" }, { status: 400 });
  await updateTable(id, patch);
  return NextResponse.json({ ok: true });
}

// Delete a table
export async function DELETE(req: NextRequest) {
  const session = await guard();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = (await req.json()) as { id: string };
  await deleteTable(id);
  return NextResponse.json({ ok: true });
}
