import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";

/**
 * Single-owner login: the app is protected by one password (APP_PASSWORD).
 * The session is a signed JWT in an httpOnly cookie.
 */

const COOKIE_NAME = "t4_session";
const SESSION_DAYS = 30;

export function isPasswordConfigured(): boolean {
  return Boolean(process.env.APP_PASSWORD?.trim());
}

function signingKey(): Uint8Array {
  const explicit = process.env.SESSION_SECRET?.trim();
  if (explicit) return new TextEncoder().encode(explicit);
  const password = process.env.APP_PASSWORD?.trim();
  if (!password) throw new Error("APP_PASSWORD is not set");
  // Derived from the password: changing the password signs everyone out.
  return createHmac("sha256", "t4-session-key").update(password).digest();
}

export function checkPassword(input: string): boolean {
  const password = process.env.APP_PASSWORD?.trim();
  if (!password) return false;
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(password).digest();
  return timingSafeEqual(a, b);
}

export async function createSession(): Promise<void> {
  const token = await new SignJWT({ sub: "owner" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(signingKey());
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" && !process.env.INSECURE_COOKIES,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function isLoggedIn(): Promise<boolean> {
  if (!isPasswordConfigured()) return false;
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return false;
  try {
    await jwtVerify(token, signingKey(), { algorithms: ["HS256"] });
    return true;
  } catch {
    return false;
  }
}

/** For pages: sends the visitor to the login page when not signed in. */
export async function requireUser(): Promise<void> {
  if (!(await isLoggedIn())) redirect("/login");
}

/** For Server Actions and Route Handlers: throws when not signed in. */
export async function assertUser(): Promise<void> {
  if (!(await isLoggedIn())) throw new Error("Unauthorized");
}
