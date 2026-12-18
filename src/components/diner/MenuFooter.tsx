"use client";

import type { Restaurant } from "@/lib/types";
import type { Locale } from "@/lib/types";
import { t } from "@/lib/i18n";
import { WEEKDAYS, WEEKDAY_LABELS, isOpenNow } from "@/lib/hours";

interface Props {
  restaurant: Restaurant;
  locale: Locale;
}

const DAY_SHORT: Record<string, Partial<Record<Locale, string>>> = {
  mon: { es: "Lun", en: "Mon", fr: "Lun", de: "Mo", pt: "Seg" },
  tue: { es: "Mar", en: "Tue", fr: "Mar", de: "Di", pt: "Ter" },
  wed: { es: "Mié", en: "Wed", fr: "Mer", de: "Mi", pt: "Qua" },
  thu: { es: "Jue", en: "Thu", fr: "Jeu", de: "Do", pt: "Qui" },
  fri: { es: "Vie", en: "Fri", fr: "Ven", de: "Fr", pt: "Sex" },
  sat: { es: "Sáb", en: "Sat", fr: "Sam", de: "Sa", pt: "Sáb" },
  sun: { es: "Dom", en: "Sun", fr: "Dim", de: "So", pt: "Dom" },
};

export default function MenuFooter({ restaurant, locale }: Props) {
  const { brand, socials, address, phone, name } = restaurant;
  const openNow = isOpenNow(brand.hoursWeekly, new Date(), brand.manualClosedDate);

  const hasLocation = !!address;
  const hasHours = !!brand.hoursWeekly;
  const hasSocials = !!(socials?.instagram || socials?.facebook || socials?.whatsapp);

  return (
    <footer className="mt-8 border-t border-white/10 px-6 py-10 text-center space-y-8">

      {/* Logo + name + description */}
      <div className="flex flex-col items-center gap-3">
        {brand.logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={brand.logoUrl}
            alt={name}
            className="h-20 w-20 rounded-full object-cover shadow-lg ring-2 ring-white/20"
          />
        )}
        <div>
          <p className="text-base font-bold" style={{ color: "var(--menu-text)" }}>{name}</p>
          {brand.description && (
            <p className="mt-0.5 text-sm" style={{ color: "var(--menu-text)", opacity: 0.6 }}>
              {t(brand.description, locale)}
            </p>
          )}
        </div>
      </div>

      {/* Social links */}
      {hasSocials && (
        <div className="flex justify-center gap-4">
          {socials?.facebook && (
            <a
              href={`https://facebook.com/${socials.facebook}`}
              target="_blank" rel="noopener noreferrer"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 transition-opacity hover:opacity-80"
              aria-label="Facebook"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" style={{ color: "var(--menu-text)" }}>
                <path d="M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z"/>
              </svg>
            </a>
          )}
          {socials?.instagram && (
            <a
              href={`https://instagram.com/${socials.instagram}`}
              target="_blank" rel="noopener noreferrer"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 transition-opacity hover:opacity-80"
              aria-label="Instagram"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" style={{ color: "var(--menu-text)" }}>
                <rect x="2" y="2" width="20" height="20" rx="5" ry="5" fill="none" stroke="currentColor" strokeWidth="2"/>
                <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2"/>
                <circle cx="17.5" cy="6.5" r="1" fill="currentColor"/>
              </svg>
            </a>
          )}
          {socials?.whatsapp && (
            <a
              href={`https://wa.me/${socials.whatsapp.replace(/\D/g, "")}`}
              target="_blank" rel="noopener noreferrer"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 transition-opacity hover:opacity-80"
              aria-label="WhatsApp"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" style={{ color: "var(--menu-text)" }}>
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
              </svg>
            </a>
          )}
        </div>
      )}

      {/* Location */}
      {hasLocation && (
        <div>
          <p className="mb-1 text-[11px] font-bold uppercase tracking-widest" style={{ color: "var(--menu-text)", opacity: 0.5 }}>
            {locale === "en" ? "Location" : "Dónde estamos"}
          </p>
          <a
            href={`https://maps.google.com/?q=${encodeURIComponent(address!)}`}
            target="_blank" rel="noopener noreferrer"
            className="text-sm underline underline-offset-2"
            style={{ color: "var(--menu-text)", opacity: 0.8 }}
          >
            {address}
          </a>
        </div>
      )}

      {/* Hours */}
      {hasHours && (
        <div>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-widest" style={{ color: "var(--menu-text)", opacity: 0.5 }}>
            {locale === "en" ? "Hours" : "Horario"}
          </p>
          <div className="mx-auto max-w-xs space-y-1">
            {/* Open now indicator */}
            <p className="text-sm font-semibold" style={{ color: openNow ? "#4ade80" : "#f87171" }}>
              {openNow ? (locale === "en" ? "● Open now" : "● Abierto ahora") : (locale === "en" ? "● Closed" : "● Cerrado ahora")}
            </p>
            {/* Group consecutive days with same hours */}
            {(() => {
              const hrs = brand.hoursWeekly;
              if (!hrs) return null;
              const groups: { start: number; end: number; label: string }[] = [];
              let i = 0;
              while (i < WEEKDAYS.length) {
                const day = WEEKDAYS[i];
                const d = hrs[day];
                const label = d?.closed ? (locale === "en" ? "Closed" : "Cerrado") : d ? `${d.open} – ${d.close}` : null;
                if (!label) { i++; continue; }
                let j = i + 1;
                while (j < WEEKDAYS.length) {
                  const nd = hrs[WEEKDAYS[j]];
                  const nl = nd?.closed ? (locale === "en" ? "Closed" : "Cerrado") : nd ? `${nd.open} – ${nd.close}` : null;
                  if (nl !== label) break;
                  j++;
                }
                groups.push({ start: i, end: j - 1, label });
                i = j;
              }
              return groups.map((g, idx) => {
                const startLabel = DAY_SHORT[WEEKDAYS[g.start]]?.[locale] ?? WEEKDAYS[g.start];
                const endLabel = DAY_SHORT[WEEKDAYS[g.end]]?.[locale] ?? WEEKDAYS[g.end];
                const rangeLabel = g.start === g.end ? startLabel : `${startLabel} – ${endLabel}`;
                return (
                  <div key={idx} className="flex justify-between text-xs" style={{ color: "var(--menu-text)", opacity: 0.7 }}>
                    <span className="font-medium">{rangeLabel}</span>
                    <span>{g.label}</span>
                  </div>
                );
              });
            })()}
          </div>
        </div>
      )}

      {/* Contact */}
      {phone && (
        <div>
          <p className="mb-1 text-[11px] font-bold uppercase tracking-widest" style={{ color: "var(--menu-text)", opacity: 0.5 }}>
            {locale === "en" ? "Contact" : "Contáctanos"}
          </p>
          <a
            href={`tel:${phone}`}
            className="flex items-center justify-center gap-2 text-sm"
            style={{ color: "var(--menu-text)", opacity: 0.8 }}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-2">
              <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.8 19.79 19.79 0 01.12 1.17 2 2 0 012.11 0h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.09 7.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 14.92z"/>
            </svg>
            {phone}
          </a>
        </div>
      )}

      {/* Privacy & credits */}
      <div className="space-y-1 pt-2">
        <p className="text-[11px]" style={{ color: "var(--menu-text)", opacity: 0.35 }}>
          © {new Date().getFullYear()} {name}
        </p>
        <p className="text-[11px]" style={{ color: "var(--menu-text)", opacity: 0.25 }}>
          {locale === "en" ? "Powered by" : "Desarrollado por"} MenuDigital
        </p>
      </div>
    </footer>
  );
}
