import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import {
  toggleProductAvailable, createProduct, updateProduct, deleteProduct, resolveRestaurantId,
} from "@/lib/data";
import type { ModifierGroup, Product } from "@/lib/types";

async function guard() {
  const session = await getSession();
  if (!session || session.restaurantId === null) return null;
  return session;
}

// Create
export async function POST(req: NextRequest) {
  const session = await guard();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json()) as Partial<Product>;
  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  const product = await createProduct({
    restaurantId,
    categoryId: body.categoryId!,
    name: body.name ?? { es: "" },
    description: body.description ?? { es: "" },
    ingredients: body.ingredients ?? { es: "" },
    price: Number(body.price ?? 0),
    imageUrl: body.imageUrl,
    videoUrl: body.videoUrl,
    allergens: body.allergens ?? [],
    dietTags: body.dietTags ?? [],
    badges: body.badges ?? [],
    spiceLevel: (body.spiceLevel ?? 0) as Product["spiceLevel"],
    available: body.available ?? true,
    upsells: body.upsells ?? [],
    modifierGroups: (body.modifierGroups ?? []) as ModifierGroup[],
    suggestAtCheckout: body.suggestAtCheckout ?? false,
    inventoryItemId: body.inventoryItemId ?? null,
    inventoryQty: body.inventoryQty ?? 1,
  });
  return NextResponse.json({ product });
}

// Update (full patch or just availability)
export async function PATCH(req: NextRequest) {
  const session = await guard();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json()) as { id: string } & Partial<Product>;
  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  if (typeof body.available === "boolean" && Object.keys(body).length === 2) {
    await toggleProductAvailable(body.id, body.available, restaurantId);
  } else {
    const { id, ...patch } = body;
    await updateProduct(id, patch, restaurantId);
  }
  return NextResponse.json({ ok: true });
}

// Delete
export async function DELETE(req: NextRequest) {
  const session = await guard();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = (await req.json()) as { id: string };
  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  await deleteProduct(id, restaurantId);
  return NextResponse.json({ ok: true });
}
