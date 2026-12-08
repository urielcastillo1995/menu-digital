import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { updateOrderStatus, deleteOrder, acceptOrderAdditions } from "@/lib/data";
import type { OrderStatus } from "@/lib/types";

export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!session || session.restaurantId === null) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = (await req.json()) as {
    id: string;
    status?: OrderStatus;
    reason?: string;
    etaNote?: string;
    action?: "accept_additions";
  };
  const { id, status, reason, etaNote, action } = body;

  if (action === "accept_additions") {
    await acceptOrderAdditions(id, etaNote);
    return NextResponse.json({ ok: true });
  }

  if (status) {
    await updateOrderStatus(id, status, reason, etaNote);
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session || session.restaurantId === null) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = (await req.json()) as { id: string };
  await deleteOrder(id);
  return NextResponse.json({ ok: true });
}
