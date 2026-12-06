import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { createTable, updateTable, deleteTable, resolveRestaurantId } from "@/lib/data";

async function guard() {
  const session = await getSession();
  if (!session || session.restaurantId === null) return null;
  return session;
}

// Create a table
export async function POST(req: NextRequest) {
  const session = await guard();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { label } = (await req.json()) as { label?: string };
  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  const table = await createTable(restaurantId, (label ?? "").trim() || "Mesa");
  return NextResponse.json({ table });
}

// Rename a table
export async function PATCH(req: NextRequest) {
  const session = await guard();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, label } = (await req.json()) as { id: string; label: string };
  if (!id || !label?.trim()) return NextResponse.json({ error: "bad request" }, { status: 400 });
  await updateTable(id, label.trim());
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
