"use client";

import { useState, useRef } from "react";
import { Product } from "@/lib/types";

interface Props {
  products: Product[];
  onAdd: (p: Product) => void;
  formatPrice: (n: number) => string;
  floatImages?: boolean;
}

const VISIBLE = 2; // items shown on each side of center

export function Carousel3D({ products, onAdd, formatPrice, floatImages }: Props) {
  const [active, setActive] = useState(0);
  const touchX = useRef<number | null>(null);

  function go(dir: number) {
    setActive((a) => (a + dir + products.length) % products.length);
  }

  function onTouchStart(e: React.TouchEvent) { touchX.current = e.touches[0].clientX; }
  function onTouchEnd(e: React.TouchEvent) {
    if (touchX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
    touchX.current = null;
  }

  const p = products[active];

  return (
    <div
      className="select-none overflow-hidden py-8"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/* Arc container */}
      <div className="relative mx-auto flex items-end justify-center" style={{ height: 260, perspective: "900px" }}>
        {products.map((prod, i) => {
          const total = products.length;
          // relative offset from active, wrapping
          let offset = i - active;
          if (offset > total / 2) offset -= total;
          if (offset < -total / 2) offset += total;

          if (Math.abs(offset) > VISIBLE) return null;

          const absOff = Math.abs(offset);
          const angle = offset * 32;
          const depth = 180 - absOff * 60;
          const scale = offset === 0 ? 1.14 : 1 - absOff * 0.18;
          const translateY = offset === 0 ? -10 : 0;    // zoom lift for center
          const opacity = 1 - absOff * 0.3;
          const size = offset === 0 ? 175 : 160 - absOff * 30;

          return (
            <div
              key={prod.id}
              onClick={() => offset !== 0 && go(offset > 0 ? 1 : -1)}
              className="absolute bottom-0 cursor-pointer transition-all duration-500"
              style={{
                transform: `rotateY(${angle}deg) translateZ(${depth}px) scale(${scale}) translateY(${translateY}px)`,
                opacity,
                zIndex: 10 - absOff,
                transformStyle: "preserve-3d",
                left: "50%",
                marginLeft: -size / 2,
              }}
            >
              <div
                className={`overflow-hidden rounded-2xl shadow-xl ${floatImages ? `img-float img-float-${(i % 6) + 1}` : ""}`}
                style={{ width: size, height: size }}
              >
                {prod.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={prod.imageUrl} alt={prod.name.es} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-neutral-100 text-5xl">🍽️</div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Nav arrows */}
      <div className="mt-6 flex items-center justify-center gap-6">
        <button
          onClick={() => go(-1)}
          className="flex h-10 w-10 items-center justify-center rounded-full text-lg font-bold text-white shadow-md transition-transform active:scale-90"
          style={{ background: "var(--brand)" }}
        >‹</button>

        <div className="text-center">
          <div className="mb-1 text-xs font-semibold uppercase tracking-widest opacity-50" style={{ color: "var(--menu-text)" }}>
            {active + 1} de {products.length}
          </div>
          <h3 className="text-lg font-extrabold uppercase tracking-wide" style={{ color: "var(--menu-text)" }}>{p?.name.es}</h3>
          {p?.description?.es && (
            <p className="mt-0.5 text-sm line-clamp-1" style={{ color: "var(--menu-text)", opacity: 0.65 }}>{p.description.es}</p>
          )}
          <div className="mt-2 flex items-center justify-center gap-3">
            <span className="text-xl font-bold" style={{ color: "var(--brand)" }}>
              {p ? formatPrice(p.price) : ""}
            </span>
            <button
              onClick={() => p && onAdd(p)}
              className="flex h-9 w-9 items-center justify-center rounded-full text-lg font-bold text-white shadow-md transition-transform active:scale-90"
              style={{ background: "var(--brand)" }}
            >+</button>
          </div>
        </div>

        <button
          onClick={() => go(1)}
          className="flex h-10 w-10 items-center justify-center rounded-full text-lg font-bold text-white shadow-md transition-transform active:scale-90"
          style={{ background: "var(--brand)" }}
        >›</button>
      </div>

      {/* Dot indicators */}
      <div className="mt-4 flex justify-center gap-1.5">
        {products.map((_, i) => (
          <button
            key={i}
            onClick={() => setActive(i)}
            className="h-1.5 rounded-full transition-all duration-300"
            style={{
              width: i === active ? 20 : 6,
              background: i === active ? "var(--brand)" : "currentColor",
              opacity: i === active ? 1 : 0.3,
            }}
          />
        ))}
      </div>
    </div>
  );
}
