// A tamper-proof login cookie.
// Cookie value = "userId.expiryTime.signature"
// The signature is made with SESSION_SECRET. If anyone edits the userId or the
// expiry, the signature no longer matches and the cookie is rejected.
import { createHmac, timingSafeEqual } from "node:crypto";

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

export function createSessionValue(userId: number) {
  const expiresAt = Date.now() + SESSION_HOURS * 60 * 60 * 1000;
  const data = `${userId}.${expiresAt}`;
  return { value: `${data}.${sign(data)}`, expires: new Date(expiresAt) };
}

// Returns the user id if the cookie is genuine and not expired, otherwise null
export function readSessionValue(value: string | undefined): number | null {
  if (!value) return null;

  const parts = value.split(".");
  if (parts.length !== 3) return null;
  const [id, expiresAt, signature] = parts;

  // Compare signatures in constant time (doesn't leak hints through timing)
  const expected = Buffer.from(sign(`${id}.${expiresAt}`));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

  if (Number(expiresAt) < Date.now()) return null; // expired

  const userId = Number(id);
  return Number.isInteger(userId) && userId > 0 ? userId : null;
}