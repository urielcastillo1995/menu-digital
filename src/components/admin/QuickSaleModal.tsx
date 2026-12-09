"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatMoney } from "@/lib/currency";
import type { Category, CurrencyCode, OrderItem, PaymentMethod, Product } from "@/lib/types";

interface CartLine { product: Product; qty: number; notes: string; }

const PAY_OPTIONS: { value: PaymentMethod; label: string }[] = [
  { value: "cash", label: "💵 Efectivo" },
  { value: "card", label: "💳 Tarjeta" },
  { value: "transfer", label: "🏦 Transferencia" },
];

export default function QuickSaleModal({
  currency,
  onClose,
  onSold,
}: {
  currency: CurrencyCode;
  onClose: () => void;
  onSold: () => void;
}) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCat, setActiveCat] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [payMethod, setPayMethod] = useState<PaymentMethod>("cash");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const fmt = (n: number) => formatMoney(n, currency);

  useEffect(() => {
    fetch("/api/admin/menu-items")
      .then((r) => r.json())
      .then((d) => {
        setCategories(d.categories ?? []);
        setProducts((d.products ?? []).filter((p: Product) => p.available !== false));
      })
      .finally(() => setLoading(false));
    setTimeout(() => searchRef.current?.focus(), 100);
  }, []);

  const filtered = products.filter((p) => {
    const matchCat = activeCat === "all" || p.categoryId === activeCat;
    const q = search.toLowerCase();
    const matchSearch = !q || (p.name.es ?? "").toLowerCase().includes(q) || (p.name.en ?? "").toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  function addToCart(p: Product) {
    setCart((cur) => {
      const existing = cur.find((l) => l.product.id === p.id && l.notes === "");
      if (existing) return cur.map((l) => l === existing ? { ...l, qty: l.qty + 1 } : l);
      return [...cur, { product: p, qty: 1, notes: "" }];
    });
  }

  function changeQty(idx: number, delta: number) {
    setCart((cur) => {
      const next = cur.map((l, i) => i === idx ? { ...l, qty: l.qty + delta } : l);
      return next.filter((l) => l.qty > 0);
    });
  }

  const subtotal = cart.reduce((s, l) => s + l.qty * l.product.price, 0);

  async function confirm() {
    if (cart.length === 0) return;
    setBusy(true);
    try {
      const items: OrderItem[] = cart.map((l) => ({
        productId: l.product.id,
        name: l.product.name.es ?? Object.values(l.product.name)[0] ?? "",
        qty: l.qty,
        unitPrice: l.product.price,
        notes: l.notes || undefined,
        eater: "caja",
      }));
      await fetch("/api/admin/quick-sale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, paymentMethod: payMethod, currency, customerName: customerName || undefined, customerPhone: customerPhone.trim() || undefined }),
      });
      setDone(true);
      setTimeout(() => { onSold(); onClose(); }, 1200);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4" onClick={onClose}>
      <div
        className="flex h-[95vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h2 className="text-lg font-bold">🛒 Venta rápida</h2>
          <button onClick={onClose} className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100">✕</button>
        </div>

        {done ? (
          <div className="flex flex-1 items-center justify-center text-center">
            <div>
              <div className="text-5xl">✅</div>
              <p className="mt-3 text-lg font-bold text-emerald-700">¡Venta registrada!</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 overflow-hidden">
            {/* Left: product browser */}
            <div className="flex flex-1 flex-col overflow-hidden border-r">
              {/* Search */}
              <div className="border-b px-3 py-2">
                <input
                  ref={searchRef}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar producto…"
                  className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-[#E8552A]"
                />
              </div>

              {/* Category tabs */}
              <div className="flex gap-1.5 overflow-x-auto border-b px-3 py-2 scrollbar-hide">
                <button
                  onClick={() => setActiveCat("all")}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${activeCat === "all" ? "bg-[#E8552A] text-white" : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"}`}
                >
                  Todo
                </button>
                {categories.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setActiveCat(c.id)}
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${activeCat === c.id ? "bg-[#E8552A] text-white" : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"}`}
                  >
                    {c.name.es ?? Object.values(c.name)[0]}
                  </button>
                ))}
              </div>

              {/* Product grid */}
              <div className="flex-1 overflow-y-auto p-3">
                {loading && <p className="p-4 text-center text-sm text-neutral-400">Cargando productos…</p>}
                {!loading && filtered.length === 0 && (
                  <p className="p-4 text-center text-sm text-neutral-400">No se encontraron productos.</p>
                )}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  {filtered.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => addToCart(p)}
                      className="flex flex-col items-start rounded-2xl border border-neutral-100 bg-neutral-50 p-3 text-left transition-all hover:border-[#E8552A]/40 hover:bg-orange-50 active:scale-95"
                    >
                      {p.imageUrl && (
                        <img src={p.imageUrl} alt="" className="mb-2 h-16 w-full rounded-xl object-cover" />
                      )}
                      <p className="line-clamp-2 text-xs font-semibold text-neutral-800">
                        {p.name.es ?? Object.values(p.name)[0]}
                      </p>
                      <p className="mt-1 text-sm font-bold text-[#E8552A]">{fmt(p.price)}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: cart */}
            <div className="flex w-72 shrink-0 flex-col">
              <div className="flex-1 overflow-y-auto p-3">
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-neutral-400">Carrito</p>
                {cart.length === 0 && (
                  <p className="text-center text-sm text-neutral-400 mt-6">Toca un producto para agregar</p>
                )}
                <ul className="space-y-2">
                  {cart.map((l, i) => (
                    <li key={i} className="rounded-xl border border-neutral-100 bg-neutral-50 p-2">
                      <p className="text-xs font-semibold text-neutral-800 line-clamp-1">
                        {l.product.name.es ?? Object.values(l.product.name)[0]}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between">
                        <div className="flex items-center gap-1">
                          <button onClick={() => changeQty(i, -1)} className="flex h-6 w-6 items-center justify-center rounded-full border text-sm font-bold hover:bg-neutral-100">−</button>
                          <span className="w-5 text-center text-sm font-bold">{l.qty}</span>
                          <button onClick={() => changeQty(i, +1)} className="flex h-6 w-6 items-center justify-center rounded-full border text-sm font-bold hover:bg-neutral-100">+</button>
                        </div>
                        <span className="text-sm font-semibold text-[#E8552A]">{fmt(l.qty * l.product.price)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Footer: total + payment + confirm */}
              <div className="border-t p-3 space-y-3">
                {/* Customer info (optional) */}
                <div className="flex gap-2">
                  <input
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Nombre (opcional)"
                    className="flex-1 rounded-xl border border-neutral-200 px-3 py-1.5 text-xs outline-none focus:border-[#E8552A]"
                  />
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Tel. para sellos"
                    className="flex-1 rounded-xl border border-neutral-200 px-3 py-1.5 text-xs outline-none focus:border-[#E8552A]"
                  />
                </div>

                {/* Payment method */}
                <div className="grid grid-cols-3 gap-1">
                  {PAY_OPTIONS.map((o) => (
                    <button
                      key={o.value}
                      onClick={() => setPayMethod(o.value)}
                      className={`rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${payMethod === o.value ? "bg-[#E8552A] text-white" : "border border-neutral-200 text-neutral-600 hover:bg-neutral-50"}`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>

                {/* Total */}
                <div className="flex items-center justify-between rounded-xl bg-neutral-50 px-3 py-2">
                  <span className="text-sm font-bold">Total</span>
                  <span className="text-xl font-black text-[#E8552A]">{fmt(subtotal)}</span>
                </div>

                <button
                  onClick={confirm}
                  disabled={cart.length === 0 || busy}
                  className="w-full rounded-2xl bg-[#E8552A] py-3 text-sm font-bold text-white disabled:opacity-40"
                >
                  {busy ? "Registrando…" : "✓ Cobrar y registrar"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
