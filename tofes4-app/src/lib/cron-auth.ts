import "server-only";
import { timingSafeEqual } from "node:crypto";
import { cronSecret } from "./config";

/** Scheduled calls authenticate with CRON_SECRET (Vercel Cron sends it as a Bearer token). */
export function isCronRequest(request: Request): boolean {
  const secret = cronSecret();
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  const given = header.startsWith("Bearer ") ? header.slice(7) : (new URL(request.url).searchParams.get("secret") ?? "");
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}
