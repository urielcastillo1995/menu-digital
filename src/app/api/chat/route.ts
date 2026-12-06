import { NextRequest, NextResponse } from "next/server";
import { getRestaurantBySlug, getProducts, logEvent } from "@/lib/data";
import { claudeChat, heuristicAnswer } from "@/lib/ai";
import type { Locale } from "@/lib/types";

export async function POST(req: NextRequest) {
  const { slug, locale = "es", messages = [] } = await req.json();
  const restaurant = await getRestaurantBySlug(slug);
  if (!restaurant) return NextResponse.json({ error: "not found" }, { status: 404 });

  const products = await getProducts(restaurant.id);
  const lastUser =
    [...messages].reverse().find((m: { role: string }) => m.role === "user")?.content ?? "";

  // RAG via Claude if configured; otherwise grounded heuristic fallback.
  let reply = await claudeChat(restaurant.name, products, messages, locale as Locale);
  let source: "ai" | "fallback" = "ai";
  if (!reply) {
    reply = heuristicAnswer(products, lastUser, locale as Locale);
    source = "fallback";
  }

  await logEvent({ restaurantId: restaurant.id, type: "chat", payload: { q: lastUser } });

  return NextResponse.json({ reply, source });
}
