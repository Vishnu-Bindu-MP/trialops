import { cookies } from "next/headers";
import { connection } from "next/server";
import { pool } from "@/lib/db";
import { SESSION_COOKIE, readSessionValue } from "@/lib/session";

export type CurrentUser = {
  id: number;
  name: string;
  role: string;
  site_id: number | null;
};

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const cookieStore = await cookies();

  // Login checks are always for "this visitor, right now", never pre-built.
  // (The session check below reads the current time to spot expired cookies.)
  await connection();

  // Only trust the cookie if its signature is valid and it hasn't expired
  const userId = readSessionValue(cookieStore.get(SESSION_COOKIE)?.value);
  if (!userId) return null;

  const result = await pool.query(
    "SELECT id, name, role, site_id FROM users WHERE id = $1",
    [userId]
  );
  return result.rows[0] ?? null;
}