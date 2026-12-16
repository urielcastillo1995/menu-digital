import { NextRequest, NextResponse } from "next/server";
import { getOrder, updateOrderStatus } from "@/lib/data";

// Public endpoint — the customer confirms they received their delivery.
// Only works if the order is in "dispatched" status.
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const order = await getOrder(id);
  if (!order) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (order.status !== "dispatched") return NextResponse.json({ error: "not_dispatched", status: order.status }, { status: 409 });
  await updateOrderStatus(id, "delivered");
  return NextResponse.json({ ok: true });
}
