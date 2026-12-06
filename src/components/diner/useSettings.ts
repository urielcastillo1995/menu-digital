"use client";

import { useEffect, useState } from "react";
import type { CurrencyCode, Locale } from "@/lib/types";

export interface DinerSettings {
  locale: Locale;
  currency: CurrencyCode;
  favorites: string[];
  largeText: boolean;
  highContrast: boolean;
}

function storageKey(slug: string) {
  return `mesa:settings:${slug}`;
}

export function useSettings(slug: string, defaults: Partial<DinerSettings>) {
  const [settings, setSettings] = useState<DinerSettings>({
    locale: defaults.locale ?? "es",
    currency: defaults.currency ?? "MXN",
    favorites: [],
    largeText: false,
    highContrast: false,
  });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey(slug));
      if (raw) setSettings((s) => ({ ...s, ...JSON.parse(raw) }));
    } catch {
      /* ignore */
    }
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(storageKey(slug), JSON.stringify(settings));
    } catch {
      /* ignore */
    }
  }, [settings, slug, loaded]);

  const update = (patch: Partial<DinerSettings>) =>
    setSettings((s) => ({ ...s, ...patch }));

  const toggleFavorite = (id: string) =>
    setSettings((s) => ({
      ...s,
      favorites: s.favorites.includes(id)
        ? s.favorites.filter((x) => x !== id)
        : [...s.favorites, id],
    }));

  return { settings, update, toggleFavorite, loaded };
}
