"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { CurrencyCode, OrderType, PaymentMethod } from "@/lib/types";
import { ui } from "@/lib/i18n";
import { formatMoney } from "@/lib/currency";
import { useCart, type CartLine } from "./cart-store";
import { useSettings } from "./useSettings";
import { useTableSession } from "./table-session";
import MpCardForm from "./MpCardForm";
import StripeCardForm from "./StripeCardForm";
import { isOpenNow, nextOpeningTime } from "@/lib/hours";
import type { WeeklyHours } from "@/lib/types";

interface Props {
  slug: string;
  restaurantName: string;
  baseCurrency: CurrencyCode;
  tipPresets: number[];
  deliveryFee: number;
  deliveryEtaMin: number;
  taxIncluded: boolean;
  primaryColor: string;
  transfer?: { bank?: string; clabe?: string; holder?: string };
  payments?: { transfer?: boolean; card?: boolean };
  cardProcessor?: "mercadopago" | "stripe";
  mpPublicKey?: string;
  stripePublicKey?: string;
  table?: string;
  hoursWeekly?: WeeklyHours;
  manualClosedDate?: string;
  enabledOrderTypes?: OrderType[];
  pickupBonus?: string;
}

export default function CartView(props: Props) {
  const { slug, baseCurrency, tipPresets, deliveryFee, table, hoursWeekly, manualClosedDate, enabledOrderTypes, pickupBonus } = props;
  const activeTypes: OrderType[] = enabledOrderTypes?.length ? enabledOrderTypes : ["pickup", "delivery", "dine_in"];
  const [openNow, setOpenNow] = useState<boolean | null>(null);
  const [nextOpen, setNextOpen] = useState<string | null>(null);
  useEffect(() => {
    const update = () => {
      const open = isOpenNow(hoursWeekly, new Date(), manualClosedDate);
      setOpenNow(open);
      setNextOpen(open === false ? nextOpeningTime(hoursWeekly, new Date(), "es", manualClosedDate) : null);
    };
    update();
    const iv = setInterval(update, 60000);
    return () => clearInterval(iv);
  }, [hoursWeekly, manualClosedDate]);
  const router = useRouter();
  const cart = useCart(slug);
  const { settings } = useSettings(slug, { locale: "es", currency: baseCurrency });
  const T = ui(settings.locale);
  const ts = useTableSession(slug, table);
  const sharedActive = ts.joined && ts.session?.status === "open";
  const [sendingMine, setSendingMine] = useState(false);

  async function submitMine() {
    if (!cart.lines.length || sendingMine) return;
    setSendingMine(true);
    try {
      await ts.submitMine(
        cart.lines.map((l) => ({
          productId: l.productId, upsellId: l.upsellId, name: l.name,
          unitPrice: l.unitPrice, qty: l.qty, notes: l.notes, forName: l.forName,
        })),
        true
      );
      router.push(`/r/${slug}/mesa?mesa=${encodeURIComponent(table!)}`);
    } finally {
      setSendingMine(false);
    }
  }

  const [type, setType] = useState<OrderType>(() => {
    if (table) return "dine_in";
    if (activeTypes.includes("pickup")) return "pickup";
    return activeTypes[0] ?? "pickup";
  });
  // Check for any existing pending order to block duplicates across all types
  const [pendingReservationId, setPendingReservationId] = useState<string | null>(null);
  const [pendingOrder, setPendingOrder] = useState<{ id: string; type: string; status: string } | null>(null);
  // "add-to" mode: the customer chose to append items to a pending order
  const [addToOrderId, setAddToOrderId] = useState<string | null>(null);
  useEffect(() => {
    const addTo = (() => { try { return localStorage.getItem(`salur:adding:${slug}`); } catch { return null; } })();
    if (addTo) { setAddToOrderId(addTo); return; } // in add-to mode, skip block check
    const stored = (() => { try { return localStorage.getItem(`salur:order:${slug}`); } catch { return null; } })();
    if (!stored) return;
    const BLOCK_STATUSES = ["pending_confirmation", "received", "preparing", "ready", "dispatched"];
    fetch(`/api/orders/${stored}`).then((r) => r.json()).then((data) => {
      const o = data?.order;
      if (!o || !BLOCK_STATUSES.includes(o.status)) return;
      if (o.type === "dine_in") setPendingReservationId(o.id);
      setPendingOrder({ id: o.id, type: o.type, status: o.status });
    }).catch(() => {});
  }, [slug]);
  const [tip, setTip] = useState<number>(tipPresets.includes(10) ? 10 : tipPresets[1] ?? 0);
  const [payment, setPayment] = useState<PaymentMethod>("card");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [street, setStreet] = useState("");
  const [houseNumber, setHouseNumber] = useState("");
  const [reference, setReference] = useState("");
  const [mapsUrl, setMapsUrl] = useState("");
  const [geoBusy, setGeoBusy] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [pickupTime, setPickupTime] = useState("");
  const [partySize, setPartySize] = useState(2);
  const [copied, setCopied] = useState<string | null>(null);
  const [showCard, setShowCard] = useState(false);
  const [showStripe, setShowStripe] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [showMapsField, setShowMapsField] = useState(false);

  // Loyalty reward detection (delivery + pickup only)
  const [loyaltyStatus, setLoyaltyStatus] = useState<{
    customerId: string; stamps: number; stampsRequired: number;
    rewardType: string; rewardValue: number; rewardAppliesTo: string;
    rewardDescription: string;
  } | null>(null);
  const [loyaltyApplied, setLoyaltyApplied] = useState(false);
  useEffect(() => {
    if ((type !== "delivery" && type !== "pickup") || phone.trim().length < 4) {
      setLoyaltyStatus(null); setLoyaltyApplied(false); return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/loyalty/check?slug=${encodeURIComponent(slug)}&phone=${encodeURIComponent(phone.trim())}`);
        if (!res.ok) return;
        const d = await res.json();
        if (!d.config?.active || !d.customer) { setLoyaltyStatus(null); return; }
        setLoyaltyStatus({
          customerId: d.customer.id, stamps: d.customer.stamps,
          stampsRequired: d.config.stampsRequired, rewardType: d.config.rewardType ?? "product",
          rewardValue: d.config.rewardValue ?? 0, rewardAppliesTo: d.config.rewardAppliesTo ?? "cart",
          rewardDescription: d.config.rewardDescription,
        });
        if (d.customer.stamps < d.config.stampsRequired) setLoyaltyApplied(false);
      } catch { /* ignore */ }
    }, 600);
    return () => clearTimeout(t);
  }, [phone, type, slug]);

  function shareLocation() {
    // Geolocation only works in a secure context (https / localhost). Over a
    // plain http LAN address (phone testing) the browser blocks it, so we guide
    // the diner to paste a Google Maps link instead.
    if (typeof window !== "undefined" && !window.isSecureContext) {
      setGeoError("Tu navegador bloquea el GPS en conexiones no seguras. Pega el link de tu ubicación de Google Maps abajo 👇");
      setShowMapsField(true);
      return;
    }
    if (!navigator.geolocation) {
      setGeoError("Tu dispositivo no permite compartir ubicación. Pega el link de Google Maps abajo 👇");
      setShowMapsField(true);
      return;
    }
    setGeoBusy(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setMapsUrl(`https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`);
        setGeoBusy(false);
      },
      (err) => {
        setGeoError(err.code === err.PERMISSION_DENIED
          ? "Diste permiso denegado. Actívalo o pega tu link de Google Maps abajo 👇"
          : "No pudimos obtener tu ubicación. Pega tu link de Google Maps abajo 👇");
        setShowMapsField(true);
        setGeoBusy(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function copy(text: string, key: string) {
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
      else {
        const ta = document.createElement("textarea");
        ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.focus(); ta.select();
        document.execCommand("copy"); document.body.removeChild(ta);
      }
      setCopied(key); setTimeout(() => setCopied(null), 1500);
    } catch { /* ignore */ }
  }

  useEffect(() => {
    document.documentElement.style.setProperty("--brand", props.primaryColor);
  }, [props.primaryColor]);

  const tipAmount = Math.round(cart.subtotal * (tip / 100));
  const delivery = type === "delivery" ? deliveryFee : 0;
  const hasLoyaltyReward = loyaltyStatus != null && loyaltyStatus.stamps >= loyaltyStatus.stampsRequired;
  function calcLoyaltyDiscount(subtotal: number): number {
    if (!loyaltyStatus) return 0;
    if (loyaltyStatus.rewardType === "fixed") return Math.min(loyaltyStatus.rewardValue, subtotal);
    if (loyaltyStatus.rewardType === "percent") return Math.round(subtotal * loyaltyStatus.rewardValue / 100 * 100) / 100;
    return 0;
  }
  const loyaltyDiscountAmt = loyaltyApplied ? calcLoyaltyDiscount(cart.subtotal) : 0;
  const total = cart.subtotal + tipAmount + delivery - loyaltyDiscountAmt;

  const cardOn = props.payments?.card === true; // card requires the owner to enable + configure Mercado Pago
  const transferOn = props.payments?.transfer !== false;
  const paymentOptions: PaymentMethod[] = useMemo(() => {
    // "Comer aquí" is a reservation: they pay at the restaurant with the waiter.
    if (type === "dine_in") return ["cash"];
    const base: PaymentMethod[] = type === "delivery" ? ["cod"] : ["cash"];
    if (cardOn) base.push("card");
    if (transferOn) base.push("transfer");
    return base;
  }, [type, cardOn, transferOn]);

  useEffect(() => {
    if (!paymentOptions.includes(payment)) setPayment(paymentOptions[0]);
  }, [paymentOptions, payment]);

  // Remember the placed order on this device so the menu can show its status
  // even if the diner leaves the order screen (see ActiveOrderBanner).
  const remember = (id: string) => { try { localStorage.setItem(`salur:order:${slug}`, id); } catch { /* ignore */ } };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function buildBody(card?: any) {
    return {
      slug,
      type,
      items: cart.lines.map((l) => ({
        productId: l.productId, upsellId: l.upsellId, qty: l.qty, notes: l.notes, name: l.name,
        unitPrice: l.unitPrice,
        modifiers: l.modifiers?.map((m) => ({ groupName: m.groupName, optionName: m.optionName, price: m.price })),
      })),
      tipPercent: tip,
      paymentMethod: payment,
      tableLabel: table ? `${T.tableNumber} ${table}` : undefined,
      pickupTime: (type === "pickup" || type === "dine_in") ? pickupTime : undefined,
      partySize: type === "dine_in" ? partySize : undefined,
      deliveryStreet: type === "delivery" ? street : undefined,
      deliveryNumber: type === "delivery" ? houseNumber : undefined,
      deliveryReference: type === "delivery" ? reference : undefined,
      deliveryMapsUrl: type === "delivery" ? (mapsUrl || undefined) : undefined,
      customerName: name || undefined,
      customerPhone: phone || undefined,
      loyaltyRedeemed: loyaltyApplied ? true : undefined,
      loyaltyDiscount: loyaltyApplied ? loyaltyDiscountAmt : undefined,
      loyaltyCustomerId: loyaltyApplied ? loyaltyStatus?.customerId : undefined,
      loyaltyRewardDescription: loyaltyApplied ? loyaltyStatus?.rewardDescription : undefined,
      card,
    };
  }

  const useStripe = props.cardProcessor === "stripe" && !!props.stripePublicKey;
  const useMp = props.cardProcessor !== "stripe" && !!props.mpPublicKey;

  // Required fields per order type. Returns an error message, or null if valid.
  function validate(): string | null {
    if (type === "dine_in" && !table) {
      if (!name.trim()) return "Escribe el nombre de la reserva.";
      if (!phone.trim()) return "Escribe tu teléfono de contacto.";
      if (!pickupTime.trim()) return "Indica tu hora de llegada.";
      if (!partySize || partySize < 1) return "Indica cuántas personas son.";
    }
    if (type === "pickup") {
      if (!name.trim()) return "Escribe el nombre de quien recoge.";
      if (!phone.trim()) return "Escribe tu teléfono de contacto.";
      if (!pickupTime.trim()) return "Indica la hora de recogida.";
    }
    if (type === "delivery") {
      if (!street.trim()) return "Escribe la calle.";
      if (!houseNumber.trim()) return "Escribe el número de casa.";
      if (!name.trim()) return "Escribe tu nombre.";
      if (!phone.trim()) return "Escribe tu teléfono.";
    }
    return null;
  }

  async function submit() {
    if (!cart.lines.length || submitting) return;

    // Add-to mode: PATCH the existing pending order instead of creating a new one.
    if (addToOrderId) {
      setSubmitting(true);
      try {
        const res = await fetch(`/api/orders/${addToOrderId}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: cart.lines.map((l) => ({
              productId: l.productId, upsellId: l.upsellId, qty: l.qty, notes: l.notes, name: l.name,
              unitPrice: l.unitPrice,
              modifiers: l.modifiers?.map((m) => ({ groupName: m.groupName, optionName: m.optionName, price: m.price })),
            })),
            tipPercent: tip,
          }),
        });
        if (res.ok) {
          cart.clear();
          try { localStorage.removeItem(`salur:adding:${slug}`); } catch { /* ignore */ }
          router.push(`/r/${slug}/order/${addToOrderId}`);
        } else {
          const d = await res.json();
          setFormError(d?.error === "order_not_editable" ? "Tu pedido ya fue entregado o cancelado y no se puede modificar." : "No se pudo agregar al pedido.");
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const err = validate();
    if (err) { setFormError(err); return; }
    setFormError(null);
    // Card + embedded form: collect the card in a modal (no redirect).
    if (payment === "card") {
      if (useStripe) { setShowStripe(true); return; }
      if (useMp) { setShowCard(true); return; }
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildBody()),
      });
      const data = await res.json();
      if (data.orderId) {
        cart.clear();
        remember(data.orderId);
        if (data.paymentUrl) window.location.href = data.paymentUrl; // Stripe / MP Checkout Pro
        else router.push(`/r/${slug}/order/${data.orderId}`);
      }
    } finally {
      setSubmitting(false);
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async function payWithCard(cardData: any): Promise<{ ok: boolean; error?: string }> {
    const card = {
      token: cardData.token,
      paymentMethodId: cardData.payment_method_id,
      installments: cardData.installments ?? 1,
      issuerId: cardData.issuer_id,
      email: cardData.payer?.email,
    };
    const res = await fetch("/api/orders", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildBody(card)),
    });
    const data = await res.json();
    if (res.ok && data.orderId) {
      cart.clear();
      setShowCard(false);
      { remember(data.orderId); router.push(`/r/${slug}/order/${data.orderId}`); }
      return { ok: true };
    }
    return { ok: false, error: data?.detail || "El pago fue rechazado. Prueba otra tarjeta." };
  }

  async function createStripeIntent() {
    const res = await fetch("/api/orders/stripe-intent", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug, type,
        items: cart.lines.map((l) => ({ productId: l.productId, upsellId: l.upsellId, qty: l.qty })),
        tipPercent: tip,
      }),
    });
    if (!res.ok) return null;
    const d = await res.json();
    return d.clientSecret ? { clientSecret: d.clientSecret, intentId: d.intentId } : null;
  }

  async function payWithStripe(intentId: string): Promise<{ ok: boolean; error?: string }> {
    const res = await fetch("/api/orders", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...buildBody(), stripeIntentId: intentId }),
    });
    const data = await res.json();
    if (res.ok && data.orderId) {
      cart.clear();
      setShowStripe(false);
      { remember(data.orderId); router.push(`/r/${slug}/order/${data.orderId}`); }
      return { ok: true };
    }
    return { ok: false, error: "El pago se hizo, pero no se pudo crear el pedido. Contacta al restaurante." };
  }

  const money = (n: number) => formatMoney(n, baseCurrency);

  // --- Table already asked for the bill ---
  if (ts.joined && ts.session?.status === "closed") {
    return (
      <div className="mx-auto grid min-h-screen max-w-md place-items-center p-6 text-center">
        <div>
          <p className="text-5xl">🧾</p>
          <p className="mt-3 text-neutral-500">La mesa ya pidió la cuenta. No se pueden enviar más pedidos.</p>
          <Link href={`/r/${slug}/mesa?mesa=${encodeURIComponent(table!)}`} className="mt-4 inline-block rounded-full bg-brand px-5 py-2 text-sm font-semibold" style={{ color: "var(--brand-fg)" }}>
            Ver la cuenta
          </Link>
        </div>
      </div>
    );
  }

  // --- Shared table flow: send my part, then wait for the others ---
  if (sharedActive) {
    const mine = cart.subtotal;
    const already = ts.me?.ready ?? false;
    const guestNames = Array.from(
      new Set(cart.lines.map((l) => l.forName).filter((x): x is string => Boolean(x)))
    );
    const setLineFor = (l: CartLine, forName?: string) => {
      cart.remove({ productId: l.productId, upsellId: l.upsellId, notes: l.notes, forName: l.forName, modifierKey: l.modifierKey });
      cart.add({ productId: l.productId, upsellId: l.upsellId, name: l.name, unitPrice: l.unitPrice, imageUrl: l.imageUrl, notes: l.notes, forName, modifiers: l.modifiers, modifierKey: l.modifierKey, qty: l.qty });
    };
    return (
      <div className="mx-auto min-h-screen max-w-md bg-[#faf8f5] pb-32">
        <header className="sticky top-0 z-10 flex items-center gap-3 border-b bg-white px-4 py-3">
          <Link href={`/r/${slug}?mesa=${encodeURIComponent(table!)}`} className="text-neutral-500">←</Link>
          <div>
            <h1 className="font-semibold">Mi pedido</h1>
            <p className="text-[11px] text-neutral-400">Mesa {table} · {ts.me?.name}</p>
          </div>
          <Link href={`/r/${slug}/mesa?mesa=${encodeURIComponent(table!)}`} className="ml-auto text-xs font-semibold text-brand">
            Ver mesa →
          </Link>
        </header>

        {already && (
          <div className="m-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            ✓ Ya enviaste tu pedido. Puedes editarlo y reenviarlo mientras la mesa no cierre.
          </div>
        )}

        {cart.lines.length === 0 ? (
          <div className="grid place-items-center p-10 text-center">
            <div>
              <p className="text-5xl">🍽️</p>
              <p className="mt-3 text-neutral-500">Aún no agregas nada.</p>
              <Link href={`/r/${slug}?mesa=${encodeURIComponent(table!)}`} className="mt-4 inline-block rounded-full bg-brand px-5 py-2 text-sm font-semibold" style={{ color: "var(--brand-fg)" }}>
                ← Ver menú
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-2 p-3">
              {cart.lines.map((l) => {
                const id = { productId: l.productId, upsellId: l.upsellId, notes: l.notes, forName: l.forName, modifierKey: l.modifierKey };
                return (
                <div key={l.productId + (l.upsellId ?? "") + (l.notes ?? "") + (l.forName ?? "")} className="flex gap-3 rounded-2xl bg-white p-3 shadow-sm">
                  {l.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={l.imageUrl} alt="" className="h-16 w-16 rounded-xl object-cover" />
                  )}
                  <div className="flex-1">
                    <div className="flex justify-between">
                      <p className="text-sm font-semibold">{l.name}</p>
                      <p className="text-sm font-bold">{money(l.unitPrice * l.qty)}</p>
                    </div>
                    {l.modifiers && l.modifiers.length > 0 && (
                      <div className="mt-0.5 flex flex-wrap gap-1">
                        {l.modifiers.map((m) => (
                          <span key={m.optionId} className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] text-neutral-600">
                            {m.optionName}{m.price > 0 ? ` +${money(m.price)}` : ""}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Para quién es */}
                    <div className="mt-1 flex items-center gap-1.5">
                      <span className="text-xs text-neutral-400">Para:</span>
                      <select
                        value={l.forName ?? ""}
                        onChange={(e) => {
                          if (e.target.value === "__new") {
                            const n = prompt("¿Para quién es este platillo? (ej. Abuela, Niño)");
                            if (n && n.trim()) setLineFor(l, n.trim());
                          } else {
                            setLineFor(l, e.target.value || undefined);
                          }
                        }}
                        className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs font-medium"
                      >
                        <option value="">Mí</option>
                        {guestNames.map((g) => <option key={g} value={g}>{g}</option>)}
                        <option value="__new">+ Otra persona…</option>
                      </select>
                    </div>

                    <NoteField
                      value={l.notes ?? ""}
                      placeholder={T.notesPlaceholder}
                      onCommit={(notes) => {
                        cart.remove(id);
                        cart.add({ productId: l.productId, upsellId: l.upsellId, name: l.name, unitPrice: l.unitPrice, imageUrl: l.imageUrl, notes, forName: l.forName, modifiers: l.modifiers, modifierKey: l.modifierKey, qty: l.qty });
                      }}
                    />
                    <div className="mt-2 flex items-center gap-3">
                      <div className="flex items-center gap-2 rounded-full border border-neutral-200">
                        <button type="button" onClick={() => cart.setQty(id, l.qty - 1)} className="px-2 text-lg">−</button>
                        <span className="text-sm">{l.qty}</span>
                        <button type="button" onClick={() => cart.setQty(id, l.qty + 1)} className="px-2 text-lg">+</button>
                      </div>
                      <button type="button" onClick={() => cart.remove(id)} className="text-xs text-neutral-400">{T.remove}</button>
                    </div>
                  </div>
                </div>
                );
              })}
            </div>

            <div className="mx-3 flex items-center justify-between rounded-2xl bg-white p-4 text-sm shadow-sm">
              <span className="font-semibold">Mi total</span>
              <span className="text-base font-bold">{money(mine)}</span>
            </div>
            <p className="px-4 pt-2 text-center text-[11px] text-neutral-400">
              Pagarás en la mesa con el mesero. Cada quien ve lo que pidió para dividir la cuenta.
            </p>
          </>
        )}

        {cart.lines.length > 0 && (
          <div className="fixed bottom-0 left-1/2 w-full max-w-md -translate-x-1/2 space-y-2 border-t bg-white p-3">
            {already && (
              <Link
                href={`/r/${slug}/mesa?mesa=${encodeURIComponent(table!)}`}
                className="block w-full rounded-2xl bg-brand py-3 text-center text-base font-bold"
                style={{ color: "var(--brand-fg)" }}
              >
                Ver estado de la mesa →
              </Link>
            )}
            <button
              type="button"
              onClick={submitMine}
              disabled={sendingMine}
              className={`w-full rounded-2xl py-3 text-base font-bold disabled:opacity-50 ${already ? "border border-neutral-200 text-neutral-700" : "bg-brand"}`}
              style={already ? undefined : { color: "var(--brand-fg)" }}
            >
              {sendingMine ? "…" : already ? `Actualizar mi pedido · ${money(mine)}` : `Enviar mi pedido a la mesa · ${money(mine)}`}
            </button>
          </div>
        )}
      </div>
    );
  }

  if (!cart.lines.length) {
    return (
      <div className="mx-auto grid min-h-screen max-w-md place-items-center p-6 text-center">
        <div>
          <p className="text-5xl">🛒</p>
          <p className="mt-3 text-neutral-500">{T.emptyCart}</p>
          <Link href={`/r/${slug}${table ? `?mesa=${table}` : ""}`} className="mt-4 inline-block rounded-full bg-brand px-5 py-2 text-sm font-semibold" style={{ color: "#fff" }}>
            ← {T.backToMenu}
          </Link>
        </div>
      </div>
    );
  }

  // Block new orders while any order is active (pending → received → preparing → ready)
  if (!table && pendingOrder) {
    const typeLabel: Record<string, string> = { delivery: "a domicilio", pickup: "para llevar", dine_in: "en mesa" };
    const code = pendingOrder.id.replace(/^o_/, "").toUpperCase();
    const isActive = pendingOrder.status !== "pending_confirmation";
    const canAdd = pendingOrder.status === "pending_confirmation" || pendingOrder.status === "received" || pendingOrder.status === "preparing" || pendingOrder.status === "ready";
    const isReadyDelivery = pendingOrder.status === "dispatched" && pendingOrder.type === "delivery";
    const isReadyPickup = pendingOrder.status === "dispatched" && pendingOrder.type === "pickup";

    const icon = isReadyDelivery ? "🛵" : isReadyPickup ? "✅" : isActive ? "👨‍🍳" : "⏳";
    const title = isReadyDelivery ? "¡Tu pedido va en camino!"
      : isReadyPickup ? "¡Tu pedido está listo para recoger!"
      : isActive ? "Tu pedido se está preparando"
      : "Pedido en espera";
    const bodyText = isReadyDelivery
      ? `Tu pedido${typeLabel[pendingOrder.type] ? ` ${typeLabel[pendingOrder.type]}` : ""} #${code} ya está en camino. Espera la entrega para hacer otro pedido.`
      : isReadyPickup
      ? `Tu pedido #${code} está listo. Pasa a recogerlo. Podrás hacer otro pedido una vez que lo recojas.`
      : isActive
      ? `Tu pedido${typeLabel[pendingOrder.type] ? ` ${typeLabel[pendingOrder.type]}` : ""} #${code} está siendo preparado. Espera a recibirlo para hacer otro pedido.`
      : `Tu pedido${typeLabel[pendingOrder.type] ? ` ${typeLabel[pendingOrder.type]}` : ""} #${code} está pendiente de confirmación por el restaurante.`;
    const bg = isReadyDelivery ? "bg-blue-50 border-blue-200" : isReadyPickup || isActive ? "bg-emerald-50 border-emerald-200" : "bg-amber-50 border-amber-200";
    const titleColor = isReadyDelivery ? "text-blue-900" : isReadyPickup || isActive ? "text-emerald-900" : "text-amber-900";
    const bodyColor = isReadyDelivery ? "text-blue-800" : isReadyPickup || isActive ? "text-emerald-800" : "text-amber-800";
    const linkColor = isReadyDelivery ? "text-blue-700" : isReadyPickup || isActive ? "text-emerald-700" : "text-amber-700";
    const addBtnClass = isActive ? "bg-emerald-600" : "bg-amber-600";

    return (
      <div className="mx-auto grid min-h-screen max-w-md place-items-center p-6 text-center">
        <div className={`rounded-3xl border p-8 ${bg}`}>
          <p className="text-5xl">{icon}</p>
          <p className={`mt-4 text-lg font-bold ${titleColor}`}>{title}</p>
          <p className={`mt-2 text-sm ${bodyColor}`}>{bodyText}</p>
          {canAdd && (
            <button
              type="button"
              onClick={() => {
                try { localStorage.setItem(`salur:adding:${slug}`, pendingOrder.id); } catch { /* ignore */ }
                setAddToOrderId(pendingOrder.id);
                setPendingOrder(null);
              }}
              className={`mt-5 block w-full rounded-2xl py-3 text-sm font-bold text-white ${addBtnClass}`}
            >
              ➕ Agregar algo más a este pedido
            </button>
          )}
          <Link
            href={`/r/${slug}/order/${pendingOrder.id}`}
            className={`mt-2 block rounded-2xl border py-3 text-sm font-semibold ${linkColor}`}
            style={{ borderColor: "currentColor" }}
          >
            Ver estado de mi pedido →
          </Link>
          <Link href={`/r/${slug}`} className={`mt-3 block text-xs underline ${linkColor}`}>
            Volver al menú
          </Link>
        </div>
      </div>
    );
  }

  const typeBtn = (v: OrderType, label: string, icon: string) => (
    <button
      type="button"
      onClick={() => setType(v)}
      className={`flex-1 rounded-xl border px-2 py-2 text-xs font-medium ${type === v ? "border-brand bg-brand/10 text-brand" : "border-neutral-200 text-neutral-500"}`}
    >
      {icon}<br />{label}
    </button>
  );

  const payLabel: Record<PaymentMethod, string> = {
    card: T.card, transfer: T.transfer, cash: T.cash, cod: T.cod,
  };

  return (
    <div className="mx-auto min-h-screen max-w-md bg-[#faf8f5] pb-32">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b bg-white px-4 py-3">
        <Link href={`/r/${slug}${table ? `?mesa=${table}` : ""}`} className="text-neutral-500">←</Link>
        <h1 className="font-semibold">{T.yourOrder}</h1>
      </header>

      {/* Add-to-order banner */}
      {addToOrderId && (
        <div className="mx-3 mt-3 flex items-center justify-between gap-2 rounded-2xl bg-amber-50 px-4 py-2.5">
          <p className="text-sm font-semibold text-amber-800">
            ➕ Agregando al pedido #{addToOrderId.replace(/^o_/, "").toUpperCase()}
          </p>
          <button
            type="button"
            onClick={() => {
              try { localStorage.removeItem(`salur:adding:${slug}`); } catch { /* ignore */ }
              setAddToOrderId(null);
            }}
            className="text-xs text-amber-600 underline"
          >
            Cancelar
          </button>
        </div>
      )}

      {/* Lines */}
      <div className="space-y-2 p-3">
        {cart.lines.map((l) => (
          <div key={l.productId + (l.upsellId ?? "") + (l.notes ?? "")} className="flex gap-3 rounded-2xl bg-white p-3 shadow-sm">
            {l.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={l.imageUrl} alt="" className="h-16 w-16 rounded-xl object-cover" />
            )}
            <div className="flex-1">
              <div className="flex justify-between">
                <p className="text-sm font-semibold">{l.name}</p>
                <p className="text-sm font-bold">{money(l.unitPrice * l.qty)}</p>
              </div>
              {l.modifiers && l.modifiers.length > 0 && (
                <div className="mt-0.5 flex flex-wrap gap-1">
                  {l.modifiers.map((m) => (
                    <span key={m.optionId} className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] text-neutral-600">
                      {m.optionName}{m.price > 0 ? ` +${money(m.price)}` : ""}
                    </span>
                  ))}
                </div>
              )}
              <NoteField
                value={l.notes ?? ""}
                onCommit={(notes) => {
                  cart.remove({ productId: l.productId, upsellId: l.upsellId, notes: l.notes, forName: l.forName, modifierKey: l.modifierKey });
                  cart.add({ productId: l.productId, upsellId: l.upsellId, name: l.name, unitPrice: l.unitPrice, imageUrl: l.imageUrl, notes, modifiers: l.modifiers, modifierKey: l.modifierKey, forName: l.forName, qty: l.qty });
                }}
                placeholder={T.notesPlaceholder}
              />
              <div className="mt-2 flex items-center gap-3">
                <div className="flex items-center gap-2 rounded-full border border-neutral-200">
                  <button type="button" onClick={() => cart.setQty({ productId: l.productId, upsellId: l.upsellId, notes: l.notes, forName: l.forName, modifierKey: l.modifierKey }, l.qty - 1)} className="px-2 text-lg">−</button>
                  <span className="text-sm">{l.qty}</span>
                  <button type="button" onClick={() => cart.setQty({ productId: l.productId, upsellId: l.upsellId, notes: l.notes, forName: l.forName, modifierKey: l.modifierKey }, l.qty + 1)} className="px-2 text-lg">+</button>
                </div>
                <button type="button" onClick={() => cart.remove({ productId: l.productId, upsellId: l.upsellId, notes: l.notes, forName: l.forName, modifierKey: l.modifierKey })} className="text-xs text-neutral-400">{T.remove}</button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Order type + type-specific fields + tip + payment — hidden in add-to mode */}
      {!addToOrderId && <>
      <div className="px-3">
        {activeTypes.length === 1 ? (
          <div className="rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-xs text-blue-700">
            ℹ️{" "}
            {activeTypes[0] === "delivery"
              ? "Por el momento solo contamos con servicio a domicilio."
              : activeTypes[0] === "pickup"
              ? "Por el momento solo contamos con servicio para llevar."
              : "Por el momento solo ofrecemos reservas en mesa."}
          </div>
        ) : (
          <>
            <p className="mb-1 text-xs font-semibold text-neutral-500">{T.orderType}</p>
            <div className="flex gap-2">
              {activeTypes.includes("dine_in") && typeBtn("dine_in", table ? T.dineIn : "Comer aquí", "🍴")}
              {activeTypes.includes("pickup") && typeBtn("pickup", T.pickup, "🥡")}
              {activeTypes.includes("delivery") && typeBtn("delivery", T.delivery, "🛵")}
            </div>
          </>
        )}
      </div>

      {/* Type-specific fields */}
      <div className="space-y-2 p-3">
        {type === "dine_in" && table && (
          <div className="rounded-xl bg-brand/10 px-3 py-2 text-sm text-brand">🍽️ {T.tableOrder}: {T.tableNumber} {table}</div>
        )}
        {type === "dine_in" && !table && pendingReservationId && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
            <p className="text-sm font-bold text-amber-800">📌 Ya tienes una reserva en espera</p>
            <p className="mt-1 text-xs text-amber-700">Tu reserva anterior está pendiente de confirmación por el restaurante. No puedes hacer otra hasta que sea aceptada o rechazada.</p>
            <a href={`/r/${slug}/order/${pendingReservationId}`}
              className="mt-2 block rounded-xl bg-amber-600 py-2 text-center text-xs font-semibold text-white">
              Ver estado de mi reserva →
            </a>
          </div>
        )}
        {type === "dine_in" && !table && !pendingReservationId && (
          <>
            <p className="text-[11px] text-neutral-400">Reserva tu lugar: el restaurante te abrirá una mesa a tu llegada y el mesero te atenderá.</p>
            <input value={name} onChange={(e) => { setName(e.target.value); setFormError(null); }} placeholder="Nombre de la reserva *" className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm" />
            <input value={phone} onChange={(e) => { setPhone(e.target.value); setFormError(null); }} type="tel" placeholder="Teléfono de contacto *" className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm" />
            <div className="relative">
              <label className="block text-[11px] text-neutral-400 mb-0.5 px-1">Hora de llegada *</label>
              <input type="time" value={pickupTime} onChange={(e) => { setPickupTime(e.target.value); setFormError(null); }} required className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm" />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-neutral-200 px-3 py-2">
              <span className="text-sm text-neutral-600">¿Cuántas personas?</span>
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => { setPartySize((n) => Math.max(1, n - 1)); setFormError(null); }} className="text-lg">−</button>
                <span className="w-6 text-center text-sm font-semibold">{partySize}</span>
                <button type="button" onClick={() => { setPartySize((n) => n + 1); setFormError(null); }} className="text-lg">+</button>
              </div>
            </div>
          </>
        )}
        {type === "pickup" && (
          <>
            {pickupBonus && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
                🎁 {pickupBonus}
              </div>
            )}
            <input value={name} onChange={(e) => { setName(e.target.value); setFormError(null); }} placeholder="Nombre de quien recoge *" className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm" />
            <input value={phone} onChange={(e) => { setPhone(e.target.value); setFormError(null); }} type="tel" placeholder="Teléfono de contacto *" className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm" />
            <div className="relative">
              <label className="block text-[11px] text-neutral-400 mb-0.5 px-1">{T.pickupTime} *</label>
              <input type="time" value={pickupTime} onChange={(e) => { setPickupTime(e.target.value); setFormError(null); }} required className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm" />
            </div>
          </>
        )}
        {type === "delivery" && (
          <>
            <div className="flex gap-2">
              <input value={street} onChange={(e) => { setStreet(e.target.value); setFormError(null); }} placeholder="Calle *" className="w-2/3 rounded-xl border border-neutral-200 px-3 py-2 text-sm" />
              <input value={houseNumber} onChange={(e) => { setHouseNumber(e.target.value); setFormError(null); }} placeholder="Número *" className="w-1/3 rounded-xl border border-neutral-200 px-3 py-2 text-sm" />
            </div>
            <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Referencia (color de casa, entre calles…)" className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm" />
            <input value={name} onChange={(e) => { setName(e.target.value); setFormError(null); }} placeholder={`${T.name} *`} className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm" />
            <input value={phone} onChange={(e) => { setPhone(e.target.value); setFormError(null); }} type="tel" placeholder={`${T.phone} *`} className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm" />

            {/* Share precise location → Google Maps link for the driver */}
            <button
              type="button"
              onClick={shareLocation}
              disabled={geoBusy}
              className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium ${mapsUrl ? "border-emerald-300 bg-emerald-50 text-emerald-700" : "border-neutral-200 text-neutral-600"}`}
            >
              {geoBusy ? "Obteniendo ubicación…" : mapsUrl ? "✓ Ubicación guardada · tocar para actualizar" : "📍 Compartir mi ubicación"}
            </button>
            {mapsUrl && (
              <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="block text-center text-xs text-brand underline">
                Ver mi ubicación en el mapa
              </a>
            )}
            {geoError && <p className="text-xs text-red-500">{geoError}</p>}

            {/* Manual Google Maps link (always works, even over http) */}
            {!showMapsField && !mapsUrl && (
              <button type="button" onClick={() => setShowMapsField(true)} className="text-center text-xs text-neutral-400 underline">
                O pega un link de Google Maps
              </button>
            )}
            {(showMapsField || mapsUrl) && (
              <div className="space-y-1">
                <input
                  value={mapsUrl}
                  onChange={(e) => setMapsUrl(e.target.value)}
                  placeholder="Pega aquí tu link de Google Maps"
                  className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm"
                />
                <a
                  href="https://www.google.com/maps"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-center text-[11px] text-neutral-400 underline"
                >
                  Abrir Google Maps para copiar el link de mi ubicación ↗
                </a>
              </div>
            )}
          </>
        )}
      </div>

      {/* Loyalty reward banner — shown as soon as phone resolves a reward */}
      {hasLoyaltyReward && !addToOrderId && (
        <div className="mx-3 my-2 rounded-2xl border border-amber-300 bg-amber-50 p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-amber-800">🎁 Premio disponible</p>
              <p className="text-xs text-amber-700 mt-0.5">{loyaltyStatus!.rewardDescription}</p>
              {loyaltyStatus!.rewardType !== "product" && (
                <p className="text-xs text-amber-600 mt-0.5">
                  {loyaltyStatus!.rewardType === "fixed"
                    ? `Descuento de ${money(loyaltyStatus!.rewardValue)}`
                    : `${loyaltyStatus!.rewardValue}% de descuento`}
                  {" "}{loyaltyStatus!.rewardAppliesTo === "product" ? "en un producto" : "en tu carrito"}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setLoyaltyApplied(!loyaltyApplied)}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${loyaltyApplied ? "bg-amber-600 text-white" : "border border-amber-400 text-amber-700"}`}
            >
              {loyaltyApplied ? "✓ Aplicado" : "Aplicar"}
            </button>
          </div>
        </div>
      )}

      {/* Tip */}
      <div className="px-3">
        <p className="mb-1 text-xs font-semibold text-neutral-500">{T.tip}</p>
        <div className="flex gap-2">
          {tipPresets.map((p) => (
            <button key={p} type="button" onClick={() => setTip(p)} className={`flex-1 rounded-xl border px-2 py-2 text-sm ${tip === p ? "border-brand bg-brand/10 text-brand" : "border-neutral-200 text-neutral-500"}`}>
              {p === 0 ? "—" : `${p}%`}
            </button>
          ))}
        </div>
      </div>

      {/* Payment */}
      <div className="p-3">
        <p className="mb-1 text-xs font-semibold text-neutral-500">{T.paymentMethod}</p>
        <div className="grid grid-cols-2 gap-2">
          {paymentOptions.map((m) => (
            <button key={m} type="button" onClick={() => setPayment(m)} className={`rounded-xl border px-3 py-2 text-sm ${payment === m ? "border-brand bg-brand/10 text-brand" : "border-neutral-200 text-neutral-500"}`}>
              {payLabel[m]}
            </button>
          ))}
        </div>

        {/* Transfer details the owner registered in Marca */}
        {payment === "transfer" && (
          <div className="mt-2 rounded-xl border border-neutral-200 bg-white p-3 text-sm">
            {(props.transfer?.clabe || props.transfer?.bank || props.transfer?.holder) ? (
              <>
                <p className="mb-2 text-xs font-semibold text-neutral-500">Transfiere a esta cuenta y guarda tu comprobante:</p>
                {props.transfer?.bank && <Row label="Banco" value={props.transfer.bank} onCopy={() => copy(props.transfer!.bank!, "bank")} copied={copied === "bank"} />}
                {props.transfer?.clabe && <Row label="CLABE" value={props.transfer.clabe} onCopy={() => copy(props.transfer!.clabe!, "clabe")} copied={copied === "clabe"} />}
                {props.transfer?.holder && <Row label="Titular" value={props.transfer.holder} onCopy={() => copy(props.transfer!.holder!, "holder")} copied={copied === "holder"} />}
                <p className="mt-2 text-[11px] text-neutral-400">Al confirmar, tu pedido queda pendiente hasta que el restaurante verifique el pago.</p>
              </>
            ) : (
              <p className="text-xs text-neutral-400">El restaurante aún no registró sus datos de transferencia. Elige otro método.</p>
            )}
          </div>
        )}

        {/* Cash / cash-on-delivery note */}
        {(payment === "cod" || payment === "cash") && (
          <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-[11px] text-amber-700">
            {payment === "cod" ? "Pagas en efectivo al recibir. El restaurante confirmará tu pedido antes de prepararlo." : "Pagas en el mostrador al recoger."}
          </p>
        )}
      </div>
      </>}

      {/* Totals */}
      <div className="mx-3 space-y-1 rounded-2xl bg-white p-4 text-sm shadow-sm">
        {addToOrderId ? (
          <div className="mt-1 flex justify-between border-t pt-2 text-base font-bold">
            <span>Productos a agregar</span><span>{money(cart.subtotal)}</span>
          </div>
        ) : (<>
          <div className="flex justify-between"><span className="text-neutral-500">{T.subtotal}</span><span>{money(cart.subtotal)}</span></div>
          <div className="flex justify-between"><span className="text-neutral-500">{T.tip}</span><span>{money(tipAmount)}</span></div>
          {type === "delivery" && (
            delivery > 0
              ? <div className="flex justify-between"><span className="text-neutral-500">{T.deliveryFee}</span><span>{money(delivery)}</span></div>
              : <div className="flex justify-between"><span className="text-neutral-500">{T.deliveryFee}</span><span className="font-semibold text-emerald-600">🎉 Gratis</span></div>
          )}
          {loyaltyApplied && loyaltyDiscountAmt > 0 && (
            <div className="flex justify-between font-medium text-emerald-600">
              <span>🎁 Descuento fidelizacion</span><span>-{money(loyaltyDiscountAmt)}</span>
            </div>
          )}
          <div className="mt-1 flex justify-between border-t pt-2 text-base font-bold"><span>{T.total}</span><span>{money(total)}</span></div>
          {props.taxIncluded && <p className="pt-1 text-[11px] text-neutral-400">IVA incluido</p>}
        </>)}
      </div>

      {/* Submit */}
      <div className="fixed bottom-0 left-1/2 w-full max-w-md -translate-x-1/2 border-t bg-white p-3">
        {formError && <p className="mb-2 text-center text-xs font-medium text-red-600">⚠️ {formError}</p>}
        {openNow === false ? (
          <div className="rounded-2xl bg-neutral-100 px-4 py-3 text-center">
            <p className="text-sm font-bold text-neutral-700">🔴 El restaurante está cerrado</p>
            <p className="mt-0.5 text-xs text-neutral-500">
              {nextOpen ? `Los pedidos no están disponibles. ${nextOpen}.` : "Los pedidos no están disponibles en este momento."}
            </p>
          </div>
        ) : (
          <button
            type="button"
            onClick={submit}
            disabled={submitting}
            className="w-full rounded-2xl bg-brand py-3 text-base font-bold disabled:opacity-50"
            style={{ color: "#fff" }}
          >
            {submitting ? "…" : addToOrderId
              ? `Agregar al pedido · ${money(cart.subtotal + Math.round(cart.subtotal * (tip / 100)))}`
              : (payment === "card" || payment === "transfer")
              ? `${T.confirmPay} · ${money(total)}`
              : `${T.placeOrder} · ${money(total)}`}
          </button>
        )}
      </div>

      {showCard && props.mpPublicKey && (
        <MpCardForm
          publicKey={props.mpPublicKey}
          amount={total}
          payerEmail={undefined}
          onPay={payWithCard}
          onClose={() => setShowCard(false)}
        />
      )}

      {showStripe && props.stripePublicKey && (
        <StripeCardForm
          publishableKey={props.stripePublicKey}
          createIntent={createStripeIntent}
          onPaid={payWithStripe}
          onClose={() => setShowStripe(false)}
        />
      )}
    </div>
  );
}

// Notes input with local state: typing stays local (no cart churn → the row
// isn't re-keyed/remounted mid-keystroke, so the keyboard keeps focus). The
// value is committed to the cart only when the field loses focus.
function NoteField({ value, placeholder, onCommit }: { value: string; placeholder?: string; onCommit: (v: string) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => { setV(value); }, [value]);
  return (
    <input
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => { if (v !== value) onCommit(v); }}
      placeholder={placeholder}
      className="mt-1 w-full rounded-lg border border-neutral-100 bg-neutral-50 px-2 py-1 text-xs"
    />
  );
}

function Row({ label, value, onCopy, copied }: { label: string; value: string; onCopy: () => void; copied: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2 py-0.5">
      <div className="min-w-0">
        <p className="text-[11px] text-neutral-400">{label}</p>
        <p className="truncate font-semibold">{value}</p>
      </div>
      <button type="button" onClick={onCopy} className="shrink-0 rounded-lg border border-neutral-200 px-2 py-1 text-xs text-neutral-600">
        {copied ? "✓ Copiado" : "Copiar"}
      </button>
    </div>
  );
}
