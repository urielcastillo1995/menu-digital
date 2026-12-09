"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import type { LoyaltyConfig, LoyaltyCustomer, LoyaltyEvent } from "@/lib/types";
import Link from "next/link";

function StampCard({ stamps, required, reward }: { stamps: number; required: number; reward: string }) {
  return (
    <div className="rounded-2xl bg-gradient-to-br from-[#E8552A] to-[#c94320] p-5 text-white shadow-lg">
      <div className="mb-1 text-xs font-semibold opacity-80">Mi tarjeta de sellos</div>
      <div className="mb-4 flex items-end justify-between">
        <span className="text-3xl font-black">{stamps}<span className="text-lg font-normal opacity-70">/{required}</span></span>
        <span className="text-sm opacity-70">Premio: {reward}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: required }).map((_, i) => (
          <div
            key={i}
            className={`flex h-10 w-10 items-center justify-center rounded-full text-xl transition-all ${
              i < stamps ? "bg-white text-[#E8552A] shadow-md" : "border-2 border-white/30 text-white/20"
            }`}
          >
            {i < stamps ? "★" : "☆"}
          </div>
        ))}
      </div>
      {stamps >= required && (
        <div className="mt-4 rounded-xl bg-white/20 p-3 text-center font-bold">
          🎁 Tienes un premio disponible. Presentate en caja para canjear.
        </div>
      )}
    </div>
  );
}

export default function SellosPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [config, setConfig] = useState<LoyaltyConfig | null>(null);
  const [customer, setCustomer] = useState<LoyaltyCustomer | null>(null);
  const [events, setEvents] = useState<LoyaltyEvent[]>([]);
  const [searched, setSearched] = useState(false);

  async function lookup() {
    if (!phone.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/loyalty/check?slug=${encodeURIComponent(slug)}&phone=${encodeURIComponent(phone.trim())}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data.error === "no_program") setError("Este restaurante no tiene programa de sellos activo.");
        else setError("No encontramos una cuenta con ese numero.");
        setCustomer(null);
        setConfig(null);
      } else {
        const data = await res.json();
        setConfig(data.config);
        setCustomer(data.customer);
        setEvents(data.events ?? []);
      }
    } catch {
      setError("Error de conexion. Intenta de nuevo.");
    } finally {
      setLoading(false);
      setSearched(true);
    }
  }

  return (
    <div className="min-h-screen bg-[#f4f2ee] px-4 py-8">
      <div className="mx-auto max-w-md">
        <Link href={`/r/${slug}`} className="mb-6 inline-block text-sm text-neutral-500 hover:text-neutral-700">
          Volver al menu
        </Link>

        <h1 className="mb-1 text-2xl font-black">Mis sellos</h1>
        <p className="mb-6 text-sm text-neutral-500">
          Ingresa tu numero de telefono para ver tu tarjeta de sellos y cuanto te falta para tu premio.
        </p>

        {/* Phone lookup */}
        <div className="mb-6 flex gap-2">
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && lookup()}
            placeholder="Ej: 9511234567"
            className="flex-1 rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#E8552A]"
          />
          <button
            onClick={lookup}
            disabled={loading || !phone.trim()}
            className="rounded-xl bg-[#E8552A] px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {loading ? "..." : "Ver"}
          </button>
        </div>

        {error && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}

        {searched && !error && !customer && config && (
          <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-700">
            Aun no tienes sellos registrados. Haz tu proximo pedido y danos tu numero para empezar a acumular.
          </p>
        )}

        {customer && config && (
          <div className="space-y-4">
            <StampCard stamps={customer.stamps} required={config.stampsRequired} reward={config.rewardDescription} />

            {/* Stats */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-white p-3 shadow-sm">
                <p className="text-xl font-black text-[#E8552A]">{config.stampsRequired - customer.stamps > 0 ? config.stampsRequired - customer.stamps : 0}</p>
                <p className="text-xs text-neutral-500">Faltan para el premio</p>
              </div>
              <div className="rounded-xl bg-white p-3 shadow-sm">
                <p className="text-xl font-black">{customer.totalEarned}</p>
                <p className="text-xs text-neutral-500">Sellos ganados</p>
              </div>
              <div className="rounded-xl bg-white p-3 shadow-sm">
                <p className="text-xl font-black">{customer.redeemedCount}</p>
                <p className="text-xs text-neutral-500">Premios canjeados</p>
              </div>
            </div>

            {/* Compra minima info */}
            <div className="rounded-xl bg-white p-3 shadow-sm text-xs text-neutral-500">
              Ganas un sello por cada pedido entregado de <strong>${config.minPurchase}+</strong>. Premio: <strong>{config.rewardDescription}</strong>.
            </div>

            {/* Event history */}
            {events.length > 0 && (
              <div className="rounded-2xl bg-white p-4 shadow-sm">
                <p className="mb-3 text-sm font-bold">Historial</p>
                <ul className="space-y-1">
                  {events.map((ev) => (
                    <li key={ev.id} className="flex items-center justify-between text-xs">
                      <span className={`font-semibold ${ev.delta > 0 ? "text-emerald-600" : "text-red-500"}`}>
                        {ev.delta > 0 ? `+${ev.delta}` : ev.delta} sello{Math.abs(ev.delta) !== 1 ? "s" : ""}
                      </span>
                      <span className="text-neutral-400">
                        {new Date(ev.createdAt).toLocaleDateString("es-MX", { day: "numeric", month: "short" })}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
