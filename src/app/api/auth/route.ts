import { NextRequest, NextResponse } from "next/server";
import { DEMO_ACCOUNTS, setSession, clearSession } from "@/lib/admin-auth";
import { getStaffByEmail } from "@/lib/data";

// POST { email, password } -> validates credentials and sets the session cookie.
export async function POST(req: NextRequest) {
  const { email, password } = await req.json();
  const key = (email ?? "").trim().toLowerCase();

  // 1) Built-in accounts (owner / super-admin).
  const account = DEMO_ACCOUNTS[key];
  if (account) {
    if (account.password !== password) {
      return NextResponse.json({ error: "invalid_credentials" }, { status: 401 });
    }
    const { password: _pw, ...session } = account;
    await setSession(session);
    return NextResponse.json({ ok: true, role: account.role });
  }

  // 2) Staff members created by the owner (stored in Supabase).
  const staff = await getStaffByEmail(key);
  if (staff && staff.password === password) {
    await setSession({
      userId: staff.id, name: staff.name, email: staff.email, role: staff.role,
      restaurantId: staff.restaurantId, restaurantSlug: staff.restaurantSlug,
      permissions: staff.permissions,
    });
    return NextResponse.json({ ok: true, role: staff.role });
  }

  return NextResponse.json({ error: "invalid_credentials" }, { status: 401 });
}

export async function DELETE() {
  await clearSession();
  return NextResponse.json({ ok: true });
}
