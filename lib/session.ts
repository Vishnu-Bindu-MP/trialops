// A tamper-proof login cookie.
// Cookie value = "userId.version.expiryTime.signature"
// The signature is made with SESSION_SECRET. If anyone edits any part,
// the signature no longer matches and the cookie is rejected.
// "version" must match users.session_version, so a password change or reset
// logs out every old session at once.
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "session";
const SESSION_HOURS = 8;

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET is missing or too short (set it in .env.local and on Vercel).");
  }
  return secret;
}

function sign(data: string): string {
  return createHmac("sha256", getSecret()).update(data).digest("base64url");
}

export function createSessionValue(userId: number, version: number) {
  const expiresAt = Date.now() + SESSION_HOURS * 60 * 60 * 1000;
  const data = `${userId}.${version}.${expiresAt}`;
  return { value: `${data}.${sign(data)}`, expires: new Date(expiresAt) };
}

// Returns { userId, version } if the cookie is genuine and not expired, otherwise null
export function readSessionValue(value: string | undefined): { userId: number; version: number } | null {
  if (!value) return null;

  const parts = value.split(".");
  if (parts.length !== 4) return null;
  const [id, version, expiresAt, signature] = parts;

  // Compare signatures in constant time (doesn't leak hints through timing)
  const expected = Buffer.from(sign(`${id}.${version}.${expiresAt}`));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

  if (Number(expiresAt) < Date.now()) return null; // expired

  const userId = Number(id);
  const ver = Number(version);
  if (!Number.isInteger(userId) || userId <= 0 || !Number.isInteger(ver) || ver < 0) return null;
  return { userId, version: ver };
}

// Gives the browser a fresh signed session cookie (used by login and password change)
export async function setSessionCookie(userId: number, version: number) {
  const session = createSessionValue(userId, version);
  const cookieStore = await cookies();
  cookieStore.delete("userId"); // remove the old, unsafe cookie if it's still there
  cookieStore.set(SESSION_COOKIE, session.value, {
    httpOnly: true, // page scripts can't read it
    sameSite: "lax", // not sent on requests started by other websites
    secure: process.env.NODE_ENV === "production", // HTTPS only on the live site
    path: "/",
    expires: session.expires, // 8 hours
  });
}