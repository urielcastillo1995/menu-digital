import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { createCategory, updateCategory, deleteCategory, resolveRestaurantId } from "@/lib/data";
import type { I18nText } from "@/lib/types";

async function guard() {
  const session = await getSession();
  if (!session || session.restaurantId === null) return null;
  return session;
}

export async function POST(req: NextRequest) {
  const session = await guard();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { name } = (await req.json()) as { name: I18nText };
  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  const category = await createCategory(restaurantId, name);
  return NextResponse.json({ category });
}

export async function PATCH(req: NextRequest) {
  const session = await guard();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, name, order, visible, schedule, layout, skipKitchen } = (await req.json()) as {
    id: string; name?: I18nText; order?: number; visible?: boolean;
    schedule?: { start: string; end: string } | null;
    layout?: string; skipKitchen?: boolean;
  };
  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  await updateCategory(id, { name, order, visible, schedule, layout: layout as import("@/lib/types").CategoryLayout | undefined, skipKitchen }, restaurantId);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const session = await guard();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = (await req.json()) as { id: string };
  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  await deleteCategory(id, restaurantId);
  return NextResponse.json({ ok: true });
}
