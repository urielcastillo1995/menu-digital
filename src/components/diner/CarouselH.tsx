"use client";

import { useEffect, useRef, useState } from "react";
import { Product } from "@/lib/types";

interface Props {
  products: Product[];
  onAdd: (p: Product) => void;
  currency: string;
  formatPrice: (n: number) => string;
  T: { addToCart: string };
  floatImages?: boolean;
}

export function CarouselH({ products, onAdd, formatPrice, floatImages }: Props) {
  const [active, setActive] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const el = itemRefs.current[active];
    if (el) el.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [active]);

  function handleScroll() {
    const container = containerRef.current;
    if (!container) return;
    const center = container.scrollLeft + container.clientWidth / 2;
    let closest = 0;
    let minDist = Infinity;
    itemRefs.current.forEach((el, i) => {
      if (!el) return;
      const elCenter = el.offsetLeft + el.offsetWidth / 2;
      const dist = Math.abs(center - elCenter);
      if (dist < minDist) { minDist = dist; closest = i; }
    });
    setActive(closest);
  }

  const p = products[active];

  return (
    <div className="select-none">
      {/* Scroll strip */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="no-scrollbar flex gap-4 overflow-x-auto px-[calc(50%-72px)] py-6 snap-x snap-mandatory"
        style={{ scrollPaddingInline: "calc(50% - 72px)" }}
      >
        {products.map((prod, i) => {
          const isActive = i === active;
          return (
            <div
              key={prod.id}
              ref={(el) => { itemRefs.current[i] = el; }}
              onClick={() => setActive(i)}
              className="snap-center shrink-0 cursor-pointer transition-all duration-300"
              style={{
                width: isActive ? 160 : 120,
                transform: isActive ? "scale(1.12) translateY(-6px)" : "scale(0.88)",
                opacity: isActive ? 1 : 0.55,
                zIndex: isActive ? 10 : 1,
                position: "relative",
              }}
            >
              <div
                className={`overflow-hidden rounded-2xl shadow-md ${floatImages ? `img-float img-float-${(i % 6) + 1}` : ""}`}
                style={{ height: isActive ? 160 : 120 }}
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

      {/* Product info */}
      {p && (
        <div className="px-4 pb-6 text-center">
          <div className="mb-1 text-xs font-semibold uppercase tracking-widest opacity-50" style={{ color: "var(--menu-text)" }}>
            {active + 1} de {products.length}
          </div>
          <h3 className="text-xl font-extrabold uppercase tracking-wide" style={{ color: "var(--menu-text)" }}>{p.name.es}</h3>
          {p.description?.es && (
            <p className="mt-1 text-sm line-clamp-2" style={{ color: "var(--menu-text)", opacity: 0.65 }}>{p.description.es}</p>
          )}
          <div className="mt-3 flex items-center justify-center gap-4">
            <span className="text-2xl font-bold" style={{ color: "var(--brand)" }}>
              {formatPrice(p.price)}
            </span>
            <button
              onClick={() => onAdd(p)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-xl font-bold text-white shadow-md transition-transform active:scale-90"
              style={{ background: "var(--brand)" }}
            >
              +
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
