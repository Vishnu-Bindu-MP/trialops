import { cookies } from "next/headers";
import { pool } from "@/lib/db";

export type CurrentUser = {
  id: number;
  name: string;
  role: string;
  site_id: number | null;
};

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const cookieStore = await cookies();
  const userId = Number(cookieStore.get("userId")?.value);
  if (!userId) return null;

  const result = await pool.query(
    "SELECT id, name, role, site_id FROM users WHERE id = $1",
    [userId]
  );
  return result.rows[0] ?? null;
}