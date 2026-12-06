import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { env, flags } from "../env";

/**
 * Server-side Supabase client (reads cookies for auth session).
 * Returns null in demo mode so callers fall back to seed data.
 */
export async function getSupabaseServer() {
  if (!flags.supabase) return null;
  const cookieStore = await cookies();
  return createServerClient(env.supabaseUrl!, env.supabaseAnonKey!, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options?: unknown }[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options as Parameters<typeof cookieStore.set>[2])
          );
        } catch {
          // Called from a Server Component — safe to ignore.
        }
      },
    },
  });
}

/** Service-role client for trusted server operations (bypasses RLS). */
export function getSupabaseAdmin() {
  if (!flags.supabase || !env.supabaseServiceKey) return null;
  return createClient(env.supabaseUrl!, env.supabaseServiceKey, {
    auth: { persistSession: false },
  });
}
