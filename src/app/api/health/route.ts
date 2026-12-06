import { NextResponse } from "next/server";
import { flags } from "@/lib/env";

// Reports which integrations are live (no secrets exposed — booleans only).
export async function GET() {
  return NextResponse.json({
    supabase: flags.supabase,
    anthropic: flags.anthropic,
    stripe: flags.stripe,
    mercadopago: flags.mercadopago,
    fx: flags.fx,
  });
}
