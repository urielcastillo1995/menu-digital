import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { createStaff, deleteStaff, updateStaffPermissions, resolveRestaurantId } from "@/lib/data";
import { canAccess, cleanPermissions, ALL_SECTIONS } from "@/lib/permissions";
import type { StaffUser } from "@/lib/types";

// Only someone with access to the "staff" section manages personnel
// (the owner always does; a staff member only if the owner granted it).
async function guard() {
  const session = await getSession();
  if (!session || session.restaurantId === null) return null;
  if (!canAccess(session.role, session.permissions, "staff")) return null;
  return session;
}

// A staff member who can reach every section is effectively an admin.
function roleFor(permissions: string[]): StaffUser["role"] {
  return ALL_SECTIONS.every((k) => permissions.includes(k)) ? "RESTAURANT_ADMIN" : "STAFF";
}

export async function POST(req: NextRequest) {
  const session = await guard();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { name, email, password, permissions } = (await req.json()) as {
    name?: string; email?: string; password?: string; permissions?: unknown;
  };
  if (!name?.trim() || !email?.trim() || !password?.trim()) {
    return NextResponse.json({ error: "missing_fields" }, { status: 400 });
  }
  const perms = cleanPermissions(permissions);
  if (perms.length === 0) {
    return NextResponse.json({ error: "no_permissions" }, { status: 400 });
  }
  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  const staff = await createStaff(restaurantId, {
    name: name.trim(), email: email.trim(), password: password.trim(),
    role: roleFor(perms), permissions: perms,
  });
  if (!staff) return NextResponse.json({ error: "email_taken" }, { status: 409 });
  return NextResponse.json({ staff });
}

export async function PATCH(req: NextRequest) {
  const session = await guard();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, permissions } = (await req.json()) as { id?: string; permissions?: unknown };
  if (!id) return NextResponse.json({ error: "missing_fields" }, { status: 400 });
  const perms = cleanPermissions(permissions);
  if (perms.length === 0) return NextResponse.json({ error: "no_permissions" }, { status: 400 });
  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  await updateStaffPermissions(id, perms, roleFor(perms), restaurantId);
  return NextResponse.json({ ok: true, permissions: perms, role: roleFor(perms) });
}

export async function DELETE(req: NextRequest) {
  const session = await guard();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = (await req.json()) as { id: string };
  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId!;
  await deleteStaff(id, restaurantId);
  return NextResponse.json({ ok: true });
}
