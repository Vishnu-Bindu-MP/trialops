import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { pool } from "@/lib/db";
import { SESSION_COOKIE, readSessionValue } from "@/lib/session";

export type CurrentUser = {
  id: number;
  name: string;
  role: string;
  site_id: number | null;
  must_change_password: boolean;
};

export async function getCurrentUser(
  options: { allowPasswordChange?: boolean } = {}
): Promise<CurrentUser | null> {
  const cookieStore = await cookies();

  // Login checks are always for "this visitor, right now", never pre-built.
  await connection();

  // Only trust the cookie if its signature is valid and it hasn't expired
  const session = readSessionValue(cookieStore.get(SESSION_COOKIE)?.value);
  if (!session) return null;

  // The user must be active, and the cookie's version must match the database.
  // (A password change or reset bumps the version, logging out old sessions.)
  const result = await pool.query(
    `SELECT id, name, role, site_id, must_change_password
     FROM users WHERE id = $1 AND active = true AND session_version = $2`,
    [session.userId, session.version]
  );
  const user: CurrentUser | null = result.rows[0] ?? null;

  // A user with a temporary password must choose their own before doing anything else
  if (user?.must_change_password && !options.allowPasswordChange) {
    redirect("/change-password");
  }
  return user;
}