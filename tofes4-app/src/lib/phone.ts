/**
 * Phone helpers. Numbers are stored as typed by the user; for WhatsApp they are
 * normalized to international digits without "+", e.g. 0521234567 -> 972521234567.
 */

export function normalizePhone(input: string): string {
  let digits = (input || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("972")) {
    const rest = digits.slice(3).replace(/^0+/, "");
    return `972${rest}`;
  }
  if (digits.startsWith("0")) return `972${digits.slice(1)}`;
  // Israeli mobile typed without the leading zero (e.g. 521234567)
  if (/^5\d{8}$/.test(digits)) return `972${digits}`;
  return digits;
}

/** Israeli mobile numbers (05X) can receive WhatsApp; landlines usually cannot. */
export function isIsraeliMobile(input: string): boolean {
  return /^9725\d{8}$/.test(normalizePhone(input));
}

/** Any number that looks like it can be used with WhatsApp. */
export function isWhatsAppCapable(input: string): boolean {
  const n = normalizePhone(input);
  if (!n) return false;
  if (n.startsWith("972")) return isIsraeliMobile(n);
  return n.length >= 10 && n.length <= 15;
}

/** 972521234567 -> 052-1234567 (Israeli numbers only; others are returned as typed). */
export function formatPhone(input: string): string {
  const n = normalizePhone(input);
  if (!n.startsWith("972")) return input;
  const local = `0${n.slice(3)}`;
  if (local.length === 10) return `${local.slice(0, 3)}-${local.slice(3)}`;
  if (local.length === 9) return `${local.slice(0, 2)}-${local.slice(2)}`;
  return local;
}

export function waLink(phone: string, text?: string): string {
  const n = normalizePhone(phone);
  return text ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : `https://wa.me/${n}`;
}

export function telLink(phone: string): string {
  const n = normalizePhone(phone);
  return n ? `tel:+${n}` : "";
}

export function mailtoLink(email: string, subject?: string, body?: string): string {
  const params: string[] = [];
  if (subject) params.push(`subject=${encodeURIComponent(subject)}`);
  if (body) params.push(`body=${encodeURIComponent(body)}`);
  return `mailto:${email}${params.length ? `?${params.join("&")}` : ""}`;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
