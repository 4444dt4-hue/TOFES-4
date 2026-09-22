import { randomBytes } from "node:crypto";

/** Random secret for a consultant's upload link (144 bits, URL safe). */
export function newToken(): string {
  return randomBytes(18).toString("base64url");
}

/** Short reference used in email subjects, e.g. [T4-AbC123xy]. */
export function refFromToken(token: string): string {
  return token.slice(0, 8);
}

/** Finds a [T4-xxxxxxxx] reference in an email subject. */
export function refFromSubject(subject: string): string | null {
  const m = subject.match(/\[T4-([A-Za-z0-9_-]{8})\]/);
  return m ? m[1] : null;
}
