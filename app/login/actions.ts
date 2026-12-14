"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { pool } from "@/lib/db";
import { logAudit } from "@/lib/audit";
import { SESSION_COOKIE, createSessionValue } from "@/lib/session";

export type LoginState = { error?: string };

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
// Same message for wrong email AND wrong password (no hints for attackers)
const GENERIC_ERROR = "Email or password is incorrect.";

// For unknown emails we still run one bcrypt check, so the reply takes the same
// time as for a real account (attackers can't tell them apart by timing).
let dummyHash: string | null = null;
async function slowFakeCheck(password: string) {
  dummyHash ??= await bcrypt.hash("timing-equaliser", 12);
  await bcrypt.compare(password, dummyHash);
}

export async function login(prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) return { error: "Please enter your email and password." };
  if (email.length > 200 || password.length > 200) return { error: GENERIC_ERROR };

  const found = await pool.query(
    `SELECT id, password_hash, failed_logins, locked_until
     FROM users WHERE LOWER(email) = $1`,
    [email]
  );
  const user = found.rows[0];

  // Unknown email, or account without a password yet
  if (!user || !user.password_hash) {
    await slowFakeCheck(password);
    return { error: GENERIC_ERROR };
  }

  // Locked after too many wrong passwords?
  if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
    const minutes = Math.ceil((new Date(user.locked_until).getTime() - Date.now()) / 60000);
    return { error: `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` };
  }

  // Check the password against the stored hash
  const correct = await bcrypt.compare(password, user.password_hash);

  if (!correct) {
    const attempts = Number(user.failed_logins) + 1;

    if (attempts >= MAX_ATTEMPTS) {
      await pool.query(
        `UPDATE users SET failed_logins = 0, locked_until = NOW() + INTERVAL '${LOCK_MINUTES} minutes' WHERE id = $1`,
        [user.id]
      );
      await logAudit({
        userId: user.id,
        tableName: "users",
        recordId: user.id,
        action: "lockout",
        newValue: `Account locked for ${LOCK_MINUTES} minutes after ${MAX_ATTEMPTS} failed logins`,
      });
      return { error: `Too many failed attempts. Try again in ${LOCK_MINUTES} minutes.` };
    }

    await pool.query("UPDATE users SET failed_logins = $1 WHERE id = $2", [attempts, user.id]);
    await logAudit({
      userId: user.id,
      tableName: "users",
      recordId: user.id,
      action: "login_failed",
      newValue: `Wrong password (attempt ${attempts} of ${MAX_ATTEMPTS})`,
    });
    return { error: GENERIC_ERROR };
  }

  // Success: reset the counter and give a signed, expiring session cookie
  await pool.query("UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = $1", [user.id]);

  const session = createSessionValue(user.id);
  const cookieStore = await cookies();
  cookieStore.delete("userId"); // remove the old, unsafe cookie if it's still there
  cookieStore.set(SESSION_COOKIE, session.value, {
    httpOnly: true, // page scripts can't read it
    sameSite: "lax", // not sent on requests started by other websites
    secure: process.env.NODE_ENV === "production", // HTTPS only on the live site
    path: "/",
    expires: session.expires, // 8 hours
  });

  redirect("/dashboard");
}

export async function logout() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  cookieStore.delete("userId");
  redirect("/login");
}