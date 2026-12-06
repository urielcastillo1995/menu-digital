// Build a wa.me link. Strips non-digits; if the number looks like a 10-digit
// Mexican number without country code, prepends 52. Returns null when there's
// no usable number.
export function waLink(phone: string | undefined | null, text: string): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.length === 10) digits = "52" + digits; // default MX country code
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/** Short order code shown to people, e.g. o_mx2al75r -> MX2AL75R */
export function orderCode(id: string): string {
  return id.replace(/^o_/, "").toUpperCase();
}
