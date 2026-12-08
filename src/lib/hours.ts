import type { DayHours, Locale, WeeklyHours, Weekday } from "./types";

export const WEEKDAYS: Weekday[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

/** Is `now` inside a category schedule window? No/empty schedule = always visible. Handles overnight (end < start). */
export function inTimeWindow(schedule: { start?: string; end?: string } | null | undefined, now: Date = new Date()): boolean {
  if (!schedule || !schedule.start || !schedule.end) return true;
  const toMin = (s: string) => {
    const [h, m] = s.split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const n = now.getHours() * 60 + now.getMinutes();
  const a = toMin(schedule.start), b = toMin(schedule.end);
  if (a === b) return true; // full day
  return a < b ? n >= a && n < b : n >= a || n < b; // overnight window
}

export const WEEKDAY_LABELS: Record<Weekday, Record<Locale, string>> = {
  mon: { es: "Lunes", en: "Monday", fr: "Lundi", de: "Montag", pt: "Segunda" },
  tue: { es: "Martes", en: "Tuesday", fr: "Mardi", de: "Dienstag", pt: "Terça" },
  wed: { es: "Miércoles", en: "Wednesday", fr: "Mercredi", de: "Mittwoch", pt: "Quarta" },
  thu: { es: "Jueves", en: "Thursday", fr: "Jeudi", de: "Donnerstag", pt: "Quinta" },
  fri: { es: "Viernes", en: "Friday", fr: "Vendredi", de: "Freitag", pt: "Sexta" },
  sat: { es: "Sábado", en: "Saturday", fr: "Samedi", de: "Samstag", pt: "Sábado" },
  sun: { es: "Domingo", en: "Sunday", fr: "Dimanche", de: "Sonntag", pt: "Domingo" },
};

export const DEFAULT_HOURS: WeeklyHours = {
  mon: { closed: false, open: "13:00", close: "23:00" },
  tue: { closed: false, open: "13:00", close: "23:00" },
  wed: { closed: false, open: "13:00", close: "23:00" },
  thu: { closed: false, open: "13:00", close: "23:00" },
  fri: { closed: false, open: "13:00", close: "23:00" },
  sat: { closed: false, open: "13:00", close: "23:00" },
  sun: { closed: false, open: "13:00", close: "23:00" },
};

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** Converts "HH:MM" (24h) to "H:MM AM/PM". */
function toAmPm(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h < 12 ? "AM" : "PM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/**
 * Returns a human-readable string for when the venue next opens, e.g.:
 * "Hoy a las 13:00", "Mañana a las 09:00", "El Viernes a las 13:00"
 * Returns null if no opening found in the next 7 days.
 */
export function nextOpeningTime(
  hours: WeeklyHours | undefined,
  now = new Date(),
  locale: Locale = "es",
  manualClosedDate?: string
): string | null {
  if (!hours) return null;
  const jsDay = now.getDay(); // 0=Sun..6=Sat
  const todayIdx = jsDay === 0 ? 6 : jsDay - 1; // 0=Mon..6=Sun
  const mins = now.getHours() * 60 + now.getMinutes();
  const isManualClosedToday = manualClosedDate && manualClosedDate === todayISO(now);

  for (let offset = 0; offset < 7; offset++) {
    const idx = (todayIdx + offset) % 7;
    const day = hours[WEEKDAYS[idx]];
    if (!day || day.closed) continue;
    // Skip today entirely if manually closed, or if opening time already passed
    if (offset === 0 && (isManualClosedToday || mins >= toMinutes(day.open))) continue;
    const label = offset === 0 ? "Abrimos hoy" : offset === 1 ? "Abrimos mañana" : `Abrimos el ${WEEKDAY_LABELS[WEEKDAYS[idx]][locale]}`;
    return `${label} a las ${toAmPm(day.open)}`;
  }
  return null;
}

/** Returns today's date as YYYY-MM-DD in local time. */
export function todayISO(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/** Is the venue open right now? Handles overnight ranges (e.g. 18:00–02:00). */
export function isOpenNow(hours: WeeklyHours | undefined, now = new Date(), manualClosedDate?: string): boolean | null {
  if (manualClosedDate && manualClosedDate === todayISO(now)) return false;
  if (!hours) return null;
  const jsDay = now.getDay(); // 0=Sun..6=Sat
  const idx = jsDay === 0 ? 6 : jsDay - 1; // map to mon..sun
  const today = hours[WEEKDAYS[idx]];
  const prev = hours[WEEKDAYS[(idx + 6) % 7]];
  const mins = now.getHours() * 60 + now.getMinutes();

  const within = (d: DayHours) => {
    if (d.closed) return false;
    const o = toMinutes(d.open), c = toMinutes(d.close);
    if (c > o) return mins >= o && mins < c; // same day
    return mins >= o || mins < c; // overnight
  };
  // Overnight spill from previous day
  if (prev && !prev.closed && toMinutes(prev.close) <= toMinutes(prev.open) && mins < toMinutes(prev.close)) {
    return true;
  }
  return today ? within(today) : null;
}
