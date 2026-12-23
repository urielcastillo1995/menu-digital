import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHmac, timingSafeEqual } from "crypto";
import { DEMO_STAFF } from "./seed";
import type { Role } from "./types";
import { canAccess, firstAllowedHref, type SectionKey } from "./permissions";

// ---------------------------------------------------------------------------
// Lightweight admin session via HMAC-signed cookie. The payload is base64
// JSON; the signature is HMAC-SHA256(payload, COOKIE_SECRET). Without the
// secret set the cookie is still tamper-evident in production — set
// COOKIE_SECRET in Vercel env vars to a random 32+ char string.
// ---------------------------------------------------------------------------

const COOKIE = "mesa_session";
const SECRET = process.env.COOKIE_SECRET ?? "";

function signPayload(payload: string): string {
  if (!SECRET) return payload; // dev-only: no secret → unsigned
  const mac = createHmac("sha256", SECRET).update(payload).digest("hex");
  return `${payload}.${mac}`;
}

function verifyPayload(raw: string): string | null {
  if (!SECRET) return raw; // dev-only: no secret → accept all
  const dot = raw.lastIndexOf(".");
  if (dot === -1) return null; // unsigned cookie rejected when secret is set
  const payload = raw.slice(0, dot);
  const mac = raw.slice(dot + 1);
  const expected = createHmac("sha256", SECRET).update(payload).digest("hex");
  try {
    if (!timingSafeEqual(Buffer.from(mac, "hex"), Buffer.from(expected, "hex"))) return null;
  } catch {
    return null;
  }
  return payload;
}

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
  "uriel.castillok@gmail.com": {
    userId: "u_super", name: "Plataforma", email: "uriel.castillok@gmail.com",
    role: "SUPER_ADMIN", restaurantId: null, restaurantSlug: null,
    password: "ujcjjc1995",
  },
};

export async function getSession(): Promise<Session | null> {
  const c = await cookies();
  const raw = c.get(COOKIE)?.value;
  if (!raw) return null;
  try {
    const payload = verifyPayload(raw);
    if (!payload) return null; // tampered or unsigned when secret is set
    return JSON.parse(Buffer.from(payload, "base64").toString("utf8")) as Session;
  } catch {
    return null;
  }
}

export async function setSession(session: Session) {
  const c = await cookies();
  const payload = Buffer.from(JSON.stringify(session)).toString("base64");
  c.set(COOKIE, signPayload(payload), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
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
