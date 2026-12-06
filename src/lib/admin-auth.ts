import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_STAFF } from "./seed";
import type { Role } from "./types";
import { canAccess, firstAllowedHref, type SectionKey } from "./permissions";

// ---------------------------------------------------------------------------
// Lightweight admin session via signed-ish cookie. In DEMO mode we accept the
// seeded accounts with any password. In live mode you would swap this for
// Supabase Auth (email magic link / password) + a profiles table carrying the
// role and restaurant_id. The route handlers below are the single swap point.
// ---------------------------------------------------------------------------

const COOKIE = "mesa_session";

export interface Session {
  userId: string;
  name: string;
  email: string;
  role: Role;
  restaurantId: string | null;
  /** Slug used to resolve the real tenant id in live (Supabase) mode. */
  restaurantSlug?: string | null;
  /** Section keys a STAFF member may access. Undefined/ignored for admins. */
  permissions?: string[];
}

// Account directory (email -> session + password). Passwords are validated in
// the auth route. Swap this for Supabase Auth + a profiles table in production.
type Account = Session & { password: string };

export const DEMO_ACCOUNTS: Record<string, Account> = {
  "test@test.com": {
    userId: "u_admin", name: "Administrador", email: "test@test.com",
    role: "RESTAURANT_ADMIN", restaurantId: "r_terraza", restaurantSlug: "la-terraza",
    password: "123456",
  },
  "super@salur.app": {
    userId: "u_super", name: "Plataforma", email: "super@salur.app",
    role: "SUPER_ADMIN", restaurantId: null, restaurantSlug: null,
    password: "123456",
  },
};

export async function getSession(): Promise<Session | null> {
  const c = await cookies();
  const raw = c.get(COOKIE)?.value;
  if (!raw) return null;
  try {
    return JSON.parse(Buffer.from(raw, "base64").toString("utf8")) as Session;
  } catch {
    return null;
  }
}

export async function setSession(session: Session) {
  const c = await cookies();
  c.set(COOKIE, Buffer.from(JSON.stringify(session)).toString("base64"), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSession() {
  const c = await cookies();
  c.delete(COOKIE);
}

/** Server guard: returns the session or redirects to login / home. */
export async function requireSession(roles?: Role[]): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/admin/login");
  if (roles && !roles.includes(s.role)) {
    redirect(s.role === "SUPER_ADMIN" ? "/super-admin" : "/admin");
  }
  return s;
}

/**
 * Server guard for a specific admin section. Admins pass through; a STAFF
 * member without this section in their permissions is redirected to the first
 * section they can access (or login), so there's no redirect loop.
 */
export async function requireAccess(section: SectionKey): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/admin/login");
  if (!canAccess(s.role, s.permissions, section)) {
    if (s.role === "SUPER_ADMIN") redirect("/super-admin");
    redirect(firstAllowedHref(s.role, s.permissions));
  }
  return s;
}

export { DEMO_STAFF };
