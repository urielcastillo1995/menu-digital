"use client";

import { useCallback, useEffect, useState } from "react";

export interface SelectedModifier {
  groupId: string;
  groupName: string;
  optionId: string;
  optionName: string;
  price: number;
}

export interface CartLine {
  productId: string;
  upsellId?: string; // chosen combo/extra option, if any
  name: string; // snapshot in current locale
  unitPrice: number; // in restaurant base currency (includes upsell surcharge + modifiers)
  qty: number;
  notes?: string;
  imageUrl?: string;
  forName?: string; // who the dish is for (ordering on behalf of someone)
  modifiers?: SelectedModifier[]; // chosen modifier options
  modifierKey?: string; // serialized modifier ids for sameLine comparison
}

export interface LineId {
  productId: string;
  upsellId?: string;
  notes?: string;
  forName?: string;
  modifierKey?: string;
}

function sameLine(l: CartLine, id: LineId): boolean {
  return (
    l.productId === id.productId &&
    (l.upsellId ?? "") === (id.upsellId ?? "") &&
    (l.notes ?? "") === (id.notes ?? "") &&
    (l.forName ?? "") === (id.forName ?? "") &&
    (l.modifierKey ?? "") === (id.modifierKey ?? "")
  );
}

function key(slug: string) {
  return `mesa:cart:${slug}`;
}

function read(slug: string): CartLine[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key(slug));
    return raw ? (JSON.parse(raw) as CartLine[]) : [];
  } catch {
    return [];
  }
}

function write(slug: string, lines: CartLine[]) {
  try {
    window.localStorage.setItem(key(slug), JSON.stringify(lines));
    window.dispatchEvent(new CustomEvent(`mesa:cart:update:${slug}`));
  } catch {
    /* ignore quota / private mode */
  }
}

export function useCart(slug: string) {
  const [lines, setLines] = useState<CartLine[]>([]);

  useEffect(() => {
    setLines(read(slug));
    const handler = () => setLines(read(slug));
    window.addEventListener(`mesa:cart:update:${slug}`, handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener(`mesa:cart:update:${slug}`, handler);
      window.removeEventListener("storage", handler);
    };
  }, [slug]);

  const add = useCallback(
    (line: Omit<CartLine, "qty"> & { qty?: number }) => {
      const cur = read(slug);
      const existing = cur.find((l) => sameLine(l, line));
      if (existing) {
        existing.qty += line.qty ?? 1;
      } else {
        cur.push({ ...line, qty: line.qty ?? 1 });
      }
      write(slug, cur);
    },
    [slug]
  );

  const setQty = useCallback(
    (id: LineId, qty: number) => {
      let cur = read(slug);
      const l = cur.find((x) => sameLine(x, id));
      if (l) l.qty = qty;
      cur = cur.filter((x) => x.qty > 0);
      write(slug, cur);
    },
    [slug]
  );

  const remove = useCallback(
    (id: LineId) => {
      const cur = read(slug).filter((x) => !sameLine(x, id));
      write(slug, cur);
    },
    [slug]
  );

  const clear = useCallback(() => write(slug, []), [slug]);

  const count = lines.reduce((s, l) => s + l.qty, 0);
  const subtotal = lines.reduce((s, l) => s + l.qty * l.unitPrice, 0);

  return { lines, add, setQty, remove, clear, count, subtotal };
}
