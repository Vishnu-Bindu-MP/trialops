"use server";

import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { setSessionCookie } from "@/lib/session";

export type PasswordState = { error?: string; success?: string };

export async function changePassword(prev: PasswordState, formData: FormData): Promise<PasswordState> {
  const user = await getCurrentUser({ allowPasswordChange: true });
  if (!user) return { error: "Please log in again." };

  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  // Password policy
  if (!current || !next || !confirm) return { error: "Please fill in all three fields." };
  if (next.length < 10) return { error: "The new password must be at least 10 characters." };
  if (next.length > 200) return { error: "The new password is too long." };
  if (!/[A-Za-z]/.test(next) || !/[0-9]/.test(next)) {
    return { error: "Use at least one letter and one number." };
  }
  if (next !== confirm) return { error: "The two new passwords don't match." };
  if (next === current) return { error: "The new password must be different from the current one." };

  // Prove it's really them: check the current password
  const found = await pool.query("SELECT password_hash FROM users WHERE id = $1", [user.id]);
  const hash = found.rows[0]?.password_hash;
  if (!hash || !(await bcrypt.compare(current, hash))) {
    return { error: "Your current password is incorrect." };
  }

  // Save the new hash, clear "must change", and bump the session version
  // (every other device using this account is logged out)
  const newHash = await bcrypt.hash(next, 12);
  const updated = await pool.query(
    `UPDATE users
     SET password_hash = $1, must_change_password = false, failed_logins = 0, locked_until = NULL,
         session_version = session_version + 1
     WHERE id = $2
     RETURNING session_version`,
    [newHash, user.id]
  );

  // Keep THIS browser logged in with a fresh cookie carrying the new version
  await setSessionCookie(user.id, Number(updated.rows[0].session_version));

  await logAudit({
    userId: user.id,
    tableName: "users",
    recordId: user.id,
    action: "password_changed",
    newValue: user.must_change_password
      ? "Temporary password replaced by the user (other sessions logged out)"
      : "Password changed by the user (other sessions logged out)",
  });

  // First-login change done: go to the app
  if (user.must_change_password) redirect("/dashboard");
  return { success: "Password changed. Any other devices using your account have been logged out." };
}