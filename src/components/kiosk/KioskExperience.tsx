"use client";

import { useState, useRef, useEffect } from "react";
import type { Restaurant, Category, Product, UpsellOption, ModifierGroup } from "@/lib/types";
import { formatMoney } from "@/lib/currency";
import { t } from "@/lib/i18n";

interface CartItem {
  product: Product;
  qty: number;
  notes: string;
  upsellId?: string;
  upsellName?: string;
  upsellPrice?: number;
  modifiers?: { groupId: string; groupName: string; optionId: string; optionName: string; price: number }[];
}

type Screen = "welcome" | "menu" | "cart" | "name" | "payment" | "terminal" | "confirm";
type DineType = "dine_in" | "takeout";

export default function KioskExperience({
  restaurant, categories, products,
}: {
  restaurant: Restaurant;
  categories: Category[];
  products: Product[];
}) {
  const [screen, setScreen] = useState<Screen>("welcome");
  const [dineType, setDineType] = useState<DineType>("dine_in");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [activeCat, setActiveCat] = useState(categories[0]?.id ?? "");
  const [payMethod, setPayMethod] = useState<"counter" | "card">("counter");
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [ticketNumber, setTicketNumber] = useState<string>("");
  const [placing, setPlacing] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [productModal, setProductModal] = useState<Product | null>(null);
  const [mpIntentId, setMpIntentId] = useState<string>("");
  const [terminalState, setTerminalState] = useState<"waiting" | "processing" | "paid" | "error">("waiting");
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const catRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const primary = restaurant.brand.primaryColor || "#E8552A";
  const kiosk = restaurant.brand.kiosk ?? {};
  const fmt = (n: number) => formatMoney(n, restaurant.baseCurrency);
  const itemUnitPrice = (item: CartItem) =>
    item.product.price + (item.upsellPrice ?? 0) + (item.modifiers ?? []).reduce((s, m) => s + m.price, 0);
  const cartTotal = cart.reduce((s, i) => s + i.qty * itemUnitPrice(i), 0);
  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  function addToCart(product: Product, opts?: { qty?: number; notes?: string; upsellId?: string; upsellName?: string; upsellPrice?: number; modifiers?: CartItem["modifiers"] }) {
    const hasUpsells = (product.upsells ?? []).length > 0;
    const hasModifiers = (product.modifierGroups ?? []).length > 0;
    if ((hasUpsells || hasModifiers) && !opts) {
      setProductModal(product);
      return;
    }
    setCart((c) => {
      // If no modifiers/upsells, group identical products together
      if (!opts?.upsellId && !opts?.modifiers?.length) {
        const idx = c.findIndex((i) => i.product.id === product.id && !i.upsellId && !i.modifiers?.length);
        if (idx >= 0) return c.map((i, j) => j === idx ? { ...i, qty: i.qty + (opts?.qty ?? 1) } : i);
      }
      return [...c, { product, qty: opts?.qty ?? 1, notes: opts?.notes ?? "", upsellId: opts?.upsellId, upsellName: opts?.upsellName, upsellPrice: opts?.upsellPrice, modifiers: opts?.modifiers }];
    });
  }

  function changeQty(productId: string, delta: number) {
    setCart((c) => c.map((i) => i.product.id === productId ? { ...i, qty: Math.max(0, i.qty + delta) } : i).filter((i) => i.qty > 0));
  }

  async function placeOrder() {
    setPlacing(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: restaurant.slug,
          type: dineType,
          tipPercent: 0,
          items: cart.map((i) => ({
            productId: i.product.id,
            name: t(i.product.name, "es") + (i.upsellName ? ` · ${i.upsellName}` : ""),
            qty: i.qty,
            notes: i.notes,
            upsellId: i.upsellId,
            modifiers: i.modifiers,
          })),
          tableLabel: "Kiosco",
          customerName: customerName.trim() || (dineType === "takeout" ? "Para llevar" : "Comer aquí"),
          paymentMethod: payMethod === "counter" ? "cash" : "card",
        }),
      });
      const data = await res.json();
      const rawId: string = data?.orderId ?? data?.order?.id ?? data?.id ?? "";
      const shortId = rawId.replace(/^o_/, "").toUpperCase().slice(-4);
      setTicketNumber(shortId || "???");
      setOrderPlaced(true);
      setScreen("confirm");
    } finally {
      setPlacing(false);
    }
  }

  async function payWithMpPoint(orderId: string) {
    const deviceId = kiosk.mpPointDeviceId ?? "";
    if (!deviceId) return; // fallback: show confirmation as counter
    setScreen("terminal");
    setTerminalState("waiting");
    const res = await fetch("/api/kiosk/mp-point", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: restaurant.slug, amount: cartTotal, orderId, deviceId }),
    });
    if (!res.ok) { setTerminalState("error"); return; }
    const data = await res.json() as { intentId: string };
    setMpIntentId(data.intentId);
    // Poll every 3 seconds
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(async () => {
      const r = await fetch(`/api/kiosk/mp-point?intentId=${data.intentId}&slug=${restaurant.slug}`);
      const d = await r.json() as { state: string };
      if (d.state === "PROCESSED") {
        clearInterval(pollRef.current!);
        setTerminalState("paid");
        setTimeout(() => setScreen("confirm"), 2000);
      } else if (["ABANDONED", "ERROR", "CANCELED"].includes(d.state)) {
        clearInterval(pollRef.current!);
        setTerminalState("error");
      } else if (d.state === "PROCESSING" || d.state === "ON_TERMINAL") {
        setTerminalState("processing");
      }
    }, 3000);
  }

  async function cancelMpPoint() {
    if (pollRef.current) clearInterval(pollRef.current);
    if (mpIntentId && kiosk.mpPointDeviceId) {
      await fetch(`/api/kiosk/mp-point?intentId=${mpIntentId}&slug=${restaurant.slug}&deviceId=${kiosk.mpPointDeviceId}`, { method: "DELETE" });
    }
    setMpIntentId("");
    setTerminalState("waiting");
    setScreen("payment");
  }

  function reset() {
    if (pollRef.current) clearInterval(pollRef.current);
    setCart([]);
    setOrderPlaced(false);
    setTicketNumber("");
    setCustomerName("");
    setMpIntentId("");
    setTerminalState("waiting");
    setDineType("dine_in");
    setScreen("welcome");
    setActiveCat(categories[0]?.id ?? "");
  }

  // Auto-reset after confirm screen
  useEffect(() => {
    if (screen !== "confirm") return;
    const t = setTimeout(reset, 12000);
    return () => clearTimeout(t);
  }, [screen]);

  if (screen === "welcome") {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-10 bg-neutral-50 p-8 text-center"
        style={{ background: `linear-gradient(135deg, ${primary}15 0%, #fff 60%)` }}>
        {restaurant.brand.logoUrl && (
          <img src={restaurant.brand.logoUrl} alt={restaurant.name} className="h-28 w-28 rounded-2xl object-contain shadow-lg" />
        )}
        <div>
          <h1 className="text-5xl font-black text-neutral-800 mb-2">Bienvenido</h1>
          <p className="text-2xl text-neutral-500">{restaurant.name}</p>
        </div>
        <p className="text-xl font-semibold text-neutral-600">¿Cómo será tu orden?</p>
        <div className="grid grid-cols-2 gap-6 w-full max-w-xl">
          <button
            onClick={() => { setDineType("dine_in"); setScreen("menu"); }}
            className="flex flex-col items-center gap-4 rounded-3xl bg-white p-8 shadow-md hover:shadow-lg transition active:scale-95 border-2 border-transparent hover:border-current"
            style={{ '--tw-border-opacity': 1 } as React.CSSProperties}
            onMouseEnter={(e) => (e.currentTarget.style.borderColor = primary)}
            onMouseLeave={(e) => (e.currentTarget.style.borderColor = "transparent")}
          >
            <span className="text-6xl">🍽️</span>
            <div>
              <p className="text-xl font-black text-neutral-800">Comer aquí</p>
              <p className="text-sm text-neutral-400">Para consumo en el local</p>
            </div>
          </button>
          <button
            onClick={() => { setDineType("takeout"); setScreen("menu"); }}
            className="flex flex-col items-center gap-4 rounded-3xl bg-white p-8 shadow-md hover:shadow-lg transition active:scale-95 border-2 border-transparent"
            onMouseEnter={(e) => (e.currentTarget.style.borderColor = primary)}
            onMouseLeave={(e) => (e.currentTarget.style.borderColor = "transparent")}
          >
            <span className="text-6xl">🥡</span>
            <div>
              <p className="text-xl font-black text-neutral-800">Para llevar</p>
              <p className="text-sm text-neutral-400">Te empacamos tu orden</p>
            </div>
          </button>
        </div>
        <p className="text-sm text-neutral-400 mt-4">Toca una opción para comenzar tu pedido</p>
      </div>
    );
  }

  if (screen === "confirm") {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-8 bg-neutral-50 p-8 text-center">
        <div className="text-8xl">✅</div>
        <h1 className="text-4xl font-black text-neutral-800">
          {customerName.trim() ? `¡Gracias, ${customerName.split(" ")[0]}!` : "¡Pedido recibido!"}
        </h1>
        {ticketNumber && (
          <div className="rounded-2xl border-2 px-10 py-5 text-center" style={{ borderColor: primary }}>
            <p className="text-sm font-semibold text-neutral-500 uppercase tracking-widest mb-1">Tu número de orden</p>
            <p className="text-6xl font-black" style={{ color: primary }}>#{ticketNumber}</p>
          </div>
        )}
        <p className="text-xl text-neutral-500">
          {payMethod === "counter"
            ? "Muestra este número en caja para pagar y recoger tu orden."
            : (kiosk.terminalNote || "Presenta tu tarjeta al cajero para completar el pago.")}
        </p>
        <p className="text-base font-semibold rounded-xl px-4 py-2 bg-neutral-100 text-neutral-600">
          {dineType === "dine_in" ? "🍽️ Para comer aquí" : "🥡 Para llevar"}
        </p>
        <p className="text-sm text-neutral-400">Esta pantalla se reiniciará automáticamente en unos segundos…</p>
        <button onClick={reset} className="mt-4 rounded-2xl px-8 py-4 text-lg font-bold text-white" style={{ background: primary }}>
          Nuevo pedido
        </button>
      </div>
    );
  }

  if (screen === "name") {
    return (
      <div className="flex h-screen flex-col bg-neutral-50">
        <header className="flex items-center gap-4 border-b bg-white px-8 py-5 shadow-sm">
          <button onClick={() => setScreen("cart")} className="text-2xl text-neutral-400 hover:text-neutral-700">←</button>
          <h1 className="text-2xl font-black text-neutral-800">¿Cómo te llamas?</h1>
        </header>
        <div className="flex flex-1 flex-col items-center justify-center gap-8 p-8">
          <p className="text-lg text-neutral-500 text-center">Escribe tu nombre para que te avisemos cuando tu orden esté lista.</p>
          <input
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && customerName.trim()) setScreen("payment"); }}
            placeholder="Tu nombre completo"
            autoFocus
            className="w-full max-w-md rounded-2xl border-2 border-neutral-200 px-6 py-5 text-2xl text-center font-semibold text-neutral-800 focus:outline-none focus:border-current"
            style={{ '--tw-ring-color': primary } as React.CSSProperties}
            onFocus={(e) => (e.target.style.borderColor = primary)}
            onBlur={(e) => (e.target.style.borderColor = "#e5e7eb")}
          />
          <button
            onClick={() => { if (customerName.trim()) setScreen("payment"); }}
            disabled={!customerName.trim()}
            className="w-full max-w-md rounded-2xl py-5 text-xl font-black text-white disabled:opacity-40 transition-opacity"
            style={{ background: primary }}
          >
            Continuar al pago →
          </button>
        </div>
      </div>
    );
  }

  if (screen === "payment") {
    const showCounter = kiosk.payAtCounter !== false;
    const showCard = kiosk.payByCard === true;
    return (
      <div className="flex h-screen flex-col bg-neutral-50">
        <header className="flex items-center gap-4 border-b bg-white px-8 py-5 shadow-sm">
          <button onClick={() => setScreen("cart")} className="text-2xl text-neutral-400 hover:text-neutral-700">←</button>
          <h1 className="text-2xl font-black text-neutral-800">¿Cómo deseas pagar?</h1>
        </header>
        <div className="flex flex-1 flex-col items-center justify-center gap-6 p-8">
          <p className="text-lg font-semibold text-neutral-500">Total a pagar: <span className="text-3xl font-black" style={{ color: primary }}>{fmt(cartTotal)}</span></p>
          <div className="grid gap-4 w-full max-w-lg">
            {showCounter && (
              <button
                onClick={() => { setPayMethod("counter"); placeOrder(); }}
                className="flex items-center gap-6 rounded-2xl border-2 bg-white p-6 shadow-sm hover:border-current transition-colors"
                style={{ borderColor: payMethod === "counter" ? primary : "#e5e7eb" }}
              >
                <span className="text-5xl">🏧</span>
                <div className="text-left">
                  <p className="text-xl font-black text-neutral-800">Pagar en caja</p>
                  <p className="text-sm text-neutral-500">Acércate al mostrador con tu ticket</p>
                </div>
              </button>
            )}
            {showCard && (
              <button
                onClick={async () => {
                  setPayMethod("card");
                  const hasDevice = kiosk.terminalType === "mercadopago_point" && !!kiosk.mpPointDeviceId;
                  if (hasDevice) {
                    // Place order first, then trigger terminal
                    setPlacing(true);
                    const r = await fetch("/api/orders", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        slug: restaurant.slug,
                        type: dineType,
                        tipPercent: 0,
                        source: "kiosk",
                        customerName: customerName.trim(),
                        items: cart.map((ci) => ({
                          productId: ci.product.id,
                          quantity: ci.qty,
                          notes: ci.notes,
                          upsellId: ci.upsellId,
                          modifiers: ci.modifiers,
                        })),
                      }),
                    });
                    setPlacing(false);
                    if (!r.ok) return;
                    const data = await r.json() as { orderId?: string };
                    const rawId = data?.orderId ?? "";
                    const num = rawId.replace(/^o_/, "").replace(/-/g, "").slice(-6).toUpperCase();
                    setTicketNumber(num);
                    setOrderPlaced(true);
                    payWithMpPoint(rawId);
                  } else {
                    placeOrder();
                  }
                }}
                className="flex items-center gap-6 rounded-2xl border-2 bg-white p-6 shadow-sm hover:border-current transition-colors"
                style={{ borderColor: payMethod === "card" ? primary : "#e5e7eb" }}
              >
                <span className="text-5xl">💳</span>
                <div className="text-left">
                  <p className="text-xl font-black text-neutral-800">Pagar con tarjeta</p>
                  <p className="text-sm text-neutral-500">
                    {kiosk.terminalType === "mercadopago_point" && kiosk.mpPointDeviceId
                      ? "Paga directo en la terminal aquí mismo"
                      : kiosk.terminalNote || "Terminal disponible en caja"}
                  </p>
                </div>
              </button>
            )}
            {!showCounter && !showCard && (
              <button
                onClick={() => { setPayMethod("counter"); placeOrder(); }}
                className="rounded-2xl p-6 text-xl font-black text-white shadow"
                style={{ background: primary }}
              >
                Confirmar pedido
              </button>
            )}
          </div>
          {placing && <p className="text-neutral-400 animate-pulse">Enviando pedido…</p>}
        </div>
      </div>
    );
  }

  if (screen === "terminal") {
    const statusMap = {
      waiting: { icon: "📡", text: "Enviando cobro a la terminal…", sub: "Espera un momento", color: "#6b7280" },
      processing: { icon: "💳", text: "Presenta tu tarjeta en la terminal", sub: "Acerca, inserta o desliza tu tarjeta", color: primary },
      paid: { icon: "✅", text: "¡Pago confirmado!", sub: "Preparando tu ticket…", color: "#16a34a" },
      error: { icon: "❌", text: "No se pudo procesar el pago", sub: "Intenta de nuevo o paga en caja", color: "#dc2626" },
    }[terminalState];
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-10 bg-neutral-50 p-8">
        <div className="flex flex-col items-center gap-4 text-center">
          <span className="text-8xl">{statusMap.icon}</span>
          <p className="text-3xl font-black text-neutral-800">{statusMap.text}</p>
          <p className="text-lg text-neutral-500">{statusMap.sub}</p>
          <p className="text-2xl font-black mt-4" style={{ color: primary }}>Total: {fmt(cartTotal)}</p>
        </div>
        {terminalState === "error" && (
          <div className="flex gap-4 w-full max-w-sm">
            <button onClick={() => setScreen("payment")} className="flex-1 rounded-2xl border-2 py-4 font-bold text-neutral-700">
              ← Volver
            </button>
            <button onClick={() => { setScreen("confirm"); }} className="flex-1 rounded-2xl py-4 font-bold text-white" style={{ background: primary }}>
              Pagar en caja
            </button>
          </div>
        )}
        {terminalState === "waiting" && (
          <button onClick={cancelMpPoint} className="text-sm text-neutral-400 underline">
            Cancelar y volver
          </button>
        )}
        {terminalState === "processing" && (
          <div className="w-16 h-2 rounded-full overflow-hidden bg-neutral-200">
            <div className="h-full animate-pulse rounded-full" style={{ background: primary, width: "60%" }} />
          </div>
        )}
      </div>
    );
  }

  if (screen === "cart") {
    return (
      <div className="flex h-screen flex-col bg-neutral-50">
        <header className="flex items-center gap-4 border-b bg-white px-8 py-5 shadow-sm">
          <button onClick={() => setScreen("menu")} className="text-2xl text-neutral-400 hover:text-neutral-700">←</button>
          <h1 className="text-2xl font-black text-neutral-800">Tu orden</h1>
        </header>
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {cart.length === 0 && (
            <p className="text-center text-neutral-400 mt-20 text-lg">Tu carrito está vacío</p>
          )}
          {cart.map((item) => (
            <div key={item.product.id} className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm">
              {item.product.imageUrl && (
                <img src={item.product.imageUrl} alt={t(item.product.name, "es")} className="h-20 w-20 rounded-xl object-cover shrink-0" />
              )}
              <div className="flex-1">
                <p className="text-lg font-bold text-neutral-800">{t(item.product.name, "es")}</p>
                <p className="text-base font-semibold" style={{ color: primary }}>{fmt(itemUnitPrice(item))}</p>
              {item.upsellName && <p className="text-xs text-neutral-400">{item.upsellName}</p>}
              {(item.modifiers ?? []).map((m) => <p key={m.optionId} className="text-xs text-neutral-400">{m.optionName}{m.price > 0 ? ` +${fmt(m.price)}` : ""}</p>)}
              </div>
              <div className="flex items-center gap-3">
                <button onClick={() => changeQty(item.product.id, -1)} className="h-10 w-10 rounded-full bg-neutral-100 text-xl font-bold hover:bg-neutral-200">−</button>
                <span className="text-xl font-black w-6 text-center">{item.qty}</span>
                <button onClick={() => changeQty(item.product.id, 1)} className="h-10 w-10 rounded-full text-xl font-bold text-white" style={{ background: primary }}>+</button>
              </div>
              <p className="w-20 text-right text-lg font-black text-neutral-800">{fmt(item.qty * itemUnitPrice(item))}</p>
            </div>
          ))}
        </div>
        {cart.length > 0 && (
          <div className="border-t bg-white p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xl font-semibold text-neutral-600">Total</span>
              <span className="text-3xl font-black" style={{ color: primary }}>{fmt(cartTotal)}</span>
            </div>
            <button onClick={() => setScreen("name")} className="w-full rounded-2xl py-5 text-xl font-black text-white" style={{ background: primary }}>
              Continuar →
            </button>
          </div>
        )}
      </div>
    );
  }

  // Menu screen
  const catProducts = (catId: string) => products.filter((p) => p.categoryId === catId && p.available !== false);

  return (
    <div className="flex h-screen flex-col bg-neutral-50 overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between border-b bg-white px-8 py-4 shadow-sm shrink-0">
        <div className="flex items-center gap-4">
          {restaurant.brand.logoUrl && (
            <img src={restaurant.brand.logoUrl} alt={restaurant.name} className="h-14 w-14 rounded-xl object-contain" />
          )}
          <div>
            <h1 className="text-2xl font-black text-neutral-800">{restaurant.name}</h1>
            <p className="text-sm text-neutral-400">
              {dineType === "dine_in" ? "🍽️ Comer aquí" : "🥡 Para llevar"} · Toca un producto para agregar
            </p>
          </div>
        </div>
        <button
          onClick={() => setScreen("cart")}
          className="relative flex items-center gap-3 rounded-2xl px-6 py-3 text-lg font-bold text-white shadow"
          style={{ background: primary }}
        >
          🛒 Ver orden
          {cartCount > 0 && (
            <span className="absolute -top-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full bg-white text-sm font-black" style={{ color: primary }}>
              {cartCount}
            </span>
          )}
          {cartTotal > 0 && <span className="text-base font-black">{fmt(cartTotal)}</span>}
        </button>
      </header>

      {/* Category bar */}
      <div className="flex gap-3 overflow-x-auto border-b bg-white px-6 py-3 shrink-0 scrollbar-hide">
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => {
              setActiveCat(cat.id);
              catRefs.current[cat.id]?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className="shrink-0 rounded-xl px-5 py-2 text-base font-semibold transition-colors"
            style={activeCat === cat.id ? { background: primary, color: "#fff" } : { background: "#f3f4f6", color: "#374151" }}
          >
            {t(cat.name, "es")}
          </button>
        ))}
      </div>

      {/* Product grid */}
      <div className="flex-1 overflow-y-auto p-6 space-y-8">
        {categories.map((cat) => {
          const prods = catProducts(cat.id);
          if (!prods.length) return null;
          return (
            <div key={cat.id} ref={(el) => { catRefs.current[cat.id] = el; }}>
              <h2 className="mb-4 text-xl font-black uppercase tracking-wide text-neutral-500">{t(cat.name, "es")}</h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {prods.map((product) => {
                  const inCart = cart.find((i) => i.product.id === product.id);
                  return (
                    <button
                      key={product.id}
                      onClick={() => addToCart(product)}
                      className="group relative flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm transition hover:shadow-md active:scale-95"
                    >
                      {product.imageUrl ? (
                        <img src={product.imageUrl} alt={t(product.name, "es")} className="h-40 w-full object-cover" />
                      ) : (
                        <div className="flex h-40 w-full items-center justify-center bg-neutral-100 text-5xl">🍽️</div>
                      )}
                      {inCart && (
                        <span className="absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-full text-sm font-black text-white shadow" style={{ background: primary }}>
                          {inCart.qty}
                        </span>
                      )}
                      <div className="flex flex-1 flex-col p-3 text-left">
                        <p className="text-sm font-bold text-neutral-800 leading-tight line-clamp-2">{t(product.name, "es")}</p>
                        {t(product.description, "es") && (
                          <p className="mt-1 text-xs text-neutral-400 line-clamp-2">{t(product.description, "es")}</p>
                        )}
                        <div className="mt-auto pt-2 flex items-center justify-between gap-2">
                          <p className="text-base font-black" style={{ color: primary }}>{fmt(product.price)}</p>
                          {((product.upsells ?? []).length > 0 || (product.modifierGroups ?? []).length > 0) && (
                            <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-semibold text-neutral-500">opciones</span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom CTA */}
      {cartCount > 0 && (
        <div className="border-t bg-white px-6 py-4 shrink-0">
          <button onClick={() => setScreen("cart")} className="w-full rounded-2xl py-4 text-xl font-black text-white shadow" style={{ background: primary }}>
            Ver orden ({cartCount} {cartCount === 1 ? "artículo" : "artículos"}) — {fmt(cartTotal)}
          </button>
        </div>
      )}

      {/* Product modal (upsells + modifiers) */}
      {productModal && (
        <KioskProductModal
          product={productModal}
          primary={primary}
          fmt={fmt}
          onClose={() => setProductModal(null)}
          onAdd={(opts) => {
            addToCart(productModal, opts);
            setProductModal(null);
          }}
        />
      )}
    </div>
  );
}

function KioskProductModal({
  product, primary, fmt, onClose, onAdd,
}: {
  product: Product;
  primary: string;
  fmt: (n: number) => string;
  onClose: () => void;
  onAdd: (opts: { qty: number; notes: string; upsellId?: string; upsellName?: string; upsellPrice?: number; modifiers?: { groupId: string; groupName: string; optionId: string; optionName: string; price: number }[] }) => void;
}) {
  const upsells = product.upsells ?? [];
  const modifierGroups = product.modifierGroups ?? [];
  const [selectedUpsell, setSelectedUpsell] = useState<UpsellOption | null>(null);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string[]>>({});
  const [note, setNote] = useState("");
  const [qty, setQty] = useState(1);

  const modifierExtra = modifierGroups.flatMap((g) =>
    (selectedOptions[g.id] ?? []).map((oid) => g.options.find((o) => o.id === oid)?.price ?? 0)
  ).reduce((s, v) => s + v, 0);

  const unitPrice = product.price + (selectedUpsell?.price ?? 0) + modifierExtra;

  const allRequired = modifierGroups.every((g) => {
    if (!g.required) return true;
    return (selectedOptions[g.id] ?? []).length >= g.min;
  });
  const canAdd = allRequired;

  function toggleOption(group: ModifierGroup, optId: string) {
    setSelectedOptions((prev) => {
      const cur = prev[group.id] ?? [];
      if (group.max === 1) return { ...prev, [group.id]: cur[0] === optId ? [] : [optId] };
      const next = cur.includes(optId) ? cur.filter((x) => x !== optId) : [...cur, optId];
      if (next.length > group.max) next.shift();
      return { ...prev, [group.id]: next };
    });
  }

  function handleConfirm() {
    const modifiers = modifierGroups.flatMap((g) =>
      (selectedOptions[g.id] ?? []).map((oid) => {
        const opt = g.options.find((o) => o.id === oid)!;
        return { groupId: g.id, groupName: t(g.name, "es"), optionId: oid, optionName: t(opt.name, "es"), price: opt.price ?? 0 };
      })
    );
    onAdd({ qty, notes: note, upsellId: selectedUpsell?.id, upsellName: selectedUpsell ? t(selectedUpsell.name, "es") : undefined, upsellPrice: selectedUpsell?.price, modifiers });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        {/* Product image */}
        {product.imageUrl && (
          <img src={product.imageUrl} alt={t(product.name, "es")} className="h-56 w-full object-cover rounded-t-3xl" />
        )}
        <div className="p-6 space-y-5">
          <div>
            <h2 className="text-2xl font-black text-neutral-800">{t(product.name, "es")}</h2>
            {t(product.description, "es") && (
              <p className="text-sm text-neutral-500 mt-1">{t(product.description, "es")}</p>
            )}
          </div>

          {/* Upsells / combos */}
          {upsells.length > 0 && (
            <div>
              <p className="text-sm font-bold text-neutral-700 mb-2 uppercase tracking-wide">¿Lo haces combo?</p>
              <div className="space-y-2">
                {upsells.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => setSelectedUpsell(selectedUpsell?.id === u.id ? null : u)}
                    className="w-full flex items-center justify-between rounded-2xl border-2 px-4 py-3 text-left transition"
                    style={{ borderColor: selectedUpsell?.id === u.id ? primary : "#e5e7eb", background: selectedUpsell?.id === u.id ? `${primary}10` : "white" }}
                  >
                    <span className="font-semibold text-neutral-800">{t(u.name, "es")}</span>
                    <span className="font-black text-sm" style={{ color: primary }}>+{fmt(u.price)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Modifier groups */}
          {modifierGroups.map((group) => (
            <div key={group.id}>
              <div className="flex items-center gap-2 mb-2">
                <p className="text-sm font-bold text-neutral-700 uppercase tracking-wide">{t(group.name, "es")}</p>
                {group.required && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-600">Requerido</span>}
                {group.max > 1 && <span className="text-xs text-neutral-400">Elige hasta {group.max}</span>}
              </div>
              <div className="space-y-2">
                {group.options.map((opt) => {
                  const sel = (selectedOptions[group.id] ?? []).includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      onClick={() => toggleOption(group, opt.id)}
                      className="w-full flex items-center justify-between rounded-2xl border-2 px-4 py-3 text-left transition"
                      style={{ borderColor: sel ? primary : "#e5e7eb", background: sel ? `${primary}10` : "white" }}
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-lg">{sel ? "✅" : (group.max === 1 ? "⭕" : "⬜")}</span>
                        <span className="font-semibold text-neutral-800">{t(opt.name, "es")}</span>
                      </div>
                      {opt.price ? <span className="text-sm font-bold" style={{ color: primary }}>+{fmt(opt.price)}</span> : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Notes */}
          <div>
            <p className="text-sm font-semibold text-neutral-500 mb-1">Nota especial (opcional)</p>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2}
              placeholder="Sin cebolla, extra salsa…"
              className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:outline-none" />
          </div>

          {/* Qty + Add */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3 rounded-xl border border-neutral-200 px-3 py-2">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="text-2xl font-bold text-neutral-500 w-8">−</button>
              <span className="text-xl font-black w-6 text-center">{qty}</span>
              <button onClick={() => setQty((q) => q + 1)} className="text-2xl font-bold w-8" style={{ color: primary }}>+</button>
            </div>
            <button
              onClick={handleConfirm}
              disabled={!canAdd}
              className="flex-1 rounded-2xl py-4 text-lg font-black text-white disabled:opacity-40 transition-opacity"
              style={{ background: primary }}
            >
              Agregar — {fmt(unitPrice * qty)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
