import { NextRequest, NextResponse } from "next/server";
import { getRestaurantBySlug, getRestaurantMpToken } from "@/lib/data";

// Create a Mercado Pago Point payment intent and send it to the physical terminal.
// The terminal shows the amount and the customer taps/inserts their card.
// Poll GET /api/kiosk/mp-point?intentId=xxx to check status.

export async function POST(req: NextRequest) {
  const body = await req.json() as { slug: string; amount: number; orderId: string; deviceId: string };
  const { slug, amount, orderId, deviceId } = body;

  if (!slug || !amount || !orderId || !deviceId) {
    return NextResponse.json({ error: "missing_params" }, { status: 400 });
  }

  const restaurant = await getRestaurantBySlug(slug);
  if (!restaurant) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const mpToken = await getRestaurantMpToken(restaurant.id);
  if (!mpToken) return NextResponse.json({ error: "no_mp_token" }, { status: 400 });

  // Create a payment intent on MP Point API
  const res = await fetch("https://api.mercadopago.com/point/integration-api/payment-intents", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${mpToken}`,
    },
    body: JSON.stringify({
      amount,
      additional_info: {
        external_reference: orderId,
        print_on_terminal: true,
        ticket_number: orderId.replace(/^o_/, "").toUpperCase().slice(-6),
      },
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    return NextResponse.json({ error: "mp_error", detail: err }, { status: 502 });
  }

  const data = await res.json() as { id: string; state: string };
  return NextResponse.json({ intentId: data.id, state: data.state });
}

// Poll payment intent status
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const intentId = searchParams.get("intentId");
  const slug = searchParams.get("slug");

  if (!intentId || !slug) return NextResponse.json({ error: "missing_params" }, { status: 400 });

  const restaurant = await getRestaurantBySlug(slug);
  if (!restaurant) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const mpToken = await getRestaurantMpToken(restaurant.id);
  if (!mpToken) return NextResponse.json({ error: "no_mp_token" }, { status: 400 });

  const res = await fetch(`https://api.mercadopago.com/point/integration-api/payment-intents/${intentId}`, {
    headers: { "Authorization": `Bearer ${mpToken}` },
  });

  if (!res.ok) return NextResponse.json({ error: "mp_error" }, { status: 502 });

  const data = await res.json() as { id: string; state: string; payment?: { id: string } };
  // States: OPEN → ON_TERMINAL → PROCESSING → PROCESSED | ABANDONED | ERROR | CANCELED
  return NextResponse.json({ intentId: data.id, state: data.state, paymentId: data.payment?.id });
}

// Cancel a payment intent (e.g. customer chose back)
export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const intentId = searchParams.get("intentId");
  const slug = searchParams.get("slug");
  const deviceId = searchParams.get("deviceId");

  if (!intentId || !slug || !deviceId) return NextResponse.json({ error: "missing_params" }, { status: 400 });

  const restaurant = await getRestaurantBySlug(slug);
  if (!restaurant) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const mpToken = await getRestaurantMpToken(restaurant.id);
  if (!mpToken) return NextResponse.json({ error: "no_mp_token" }, { status: 400 });

  await fetch(`https://api.mercadopago.com/point/integration-api/devices/${deviceId}/payment-intents/${intentId}`, {
    method: "DELETE",
    headers: { "Authorization": `Bearer ${mpToken}` },
  });

  return NextResponse.json({ ok: true });
}
