"use client";

import { useEffect, useRef, useState } from "react";

export default function PromoCarousel({ images }: { images: string[] }) {
  const imgs = (images ?? []).filter(Boolean).slice(0, 3);
  const [idx, setIdx] = useState(0);
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    if (imgs.length <= 1) return;
    const iv = setInterval(() => setIdx((i) => (i + 1) % imgs.length), 4500);
    return () => clearInterval(iv);
  }, [imgs.length]);

  if (imgs.length === 0) return null;
  const safe = Math.min(idx, imgs.length - 1);

  return (
    <div className="px-3 pt-3">
      <div
        className="relative overflow-hidden rounded-2xl shadow-sm"
        onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (touchX.current == null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 40) setIdx((i) => (i + (dx < 0 ? 1 : imgs.length - 1)) % imgs.length);
          touchX.current = null;
        }}
      >
        <div className="flex transition-transform duration-500 ease-out" style={{ transform: `translateX(-${safe * 100}%)` }}>
          {imgs.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={src} alt={`Promoción ${i + 1}`} className="h-36 w-full shrink-0 object-cover" loading={i === 0 ? "eager" : "lazy"} />
          ))}
        </div>
        {imgs.length > 1 && (
          <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1.5">
            {imgs.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setIdx(i)}
                aria-label={`Ir a promoción ${i + 1}`}
                className={`h-1.5 rounded-full bg-white shadow transition-all ${safe === i ? "w-5" : "w-1.5 bg-white/60"}`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
