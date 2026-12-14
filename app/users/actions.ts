"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export type NewUserState = { error?: string; success?: string; email?: string; tempPassword?: string };
export type ResetState = { error?: string; tempPassword?: string };
export type EditUserState = { error?: string; success?: string };

const ROLES = ["admin", "coordinator", "viewer"];
const ROLE_LABEL: Record<string, string> = { admin: "Admin", coordinator: "Coordinator", viewer: "Viewer" };
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// A random one-time password, e.g. "Tmp-3fa91c0b2d7e"
function makeTempPassword() {
  return "Tmp-" + randomBytes(6).toString("hex");
}

async function requireAdmin() {
  const user = await getCurrentUser();
  return user && user.role === "admin" ? user : null;
}

// Shared checks for "add user" and "edit user"
async function readUserForm(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const role = String(formData.get("role") ?? "");
  const siteIdRaw = Number(formData.get("siteId"));

  if (name.length < 2 || name.length > 60) return { error: "Please enter a name (2–60 characters)." };
  if (email.length > 200 || !EMAIL_PATTERN.test(email)) return { error: "Please enter a valid email address." };
  if (!ROLES.includes(role)) return { error: "Please choose a role." };

  // Coordinators must belong to a real hospital; others belong to none
  let siteId: number | null = null;
  let hospital = "";
  if (role === "coordinator") {
    if (!siteIdRaw) return { error: "Coordinators need a hospital." };
    const site = await pool.query("SELECT id, hospital_name FROM sites WHERE id = $1", [siteIdRaw]);
    if (!site.rows[0]) return { error: "That hospital doesn't exist." };
    siteId = site.rows[0].id;
    hospital = site.rows[0].hospital_name;
  }

  return { name, email, role, siteId, hospital, fullName: `${name} (${ROLE_LABEL[role]})` };
}

// ── Add a new user with a temporary password ──
export async function createUser(prev: NewUserState, formData: FormData): Promise<NewUserState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Only admins can add users." };

  const form = await readUserForm(formData);
  if ("error" in form) return { error: form.error };

  const tempPassword = makeTempPassword();
  const hash = await bcrypt.hash(tempPassword, 12);

  let newId: number;
  try {
    const inserted = await pool.query(
      `INSERT INTO users (name, email, role, site_id, password_hash, must_change_password)
       VALUES ($1, $2, $3, $4, $5, true)
       RETURNING id`,
      [form.fullName, form.email, form.role, form.siteId, hash]
    );
    newId = inserted.rows[0].id;
  } catch (err) {
    // 23505 = PostgreSQL "unique value already exists" (the email)
    if ((err as { code?: string }).code === "23505") return { error: "A user with this email already exists." };
    throw err;
  }

  await logAudit({
    userId: admin.id,
    tableName: "users",
    recordId: newId,
    action: "create",
    newValue: `${form.fullName}, ${form.email}${form.hospital ? ", " + form.hospital : ""} (temporary password issued)`,
  });

  revalidatePath("/users");
  revalidatePath("/sites");
  revalidatePath("/dashboard");
  return { success: `${form.name} was added.`, email: form.email, tempPassword };
}

// ── Edit name, email, role or hospital ──
export async function updateUser(prev: EditUserState, formData: FormData): Promise<EditUserState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Only admins can edit users." };

  const userId = Number(formData.get("userId"));
  const form = await readUserForm(formData);
  if ("error" in form) return { error: form.error };

  // Nobody can remove their own admin role (no locking yourself out)
  if (userId === admin.id && form.role !== "admin") {
    return { error: "You can't remove your own admin role." };
  }

  const found = await pool.query(
    `SELECT u.name, u.email, u.role, u.site_id, s.hospital_name
     FROM users u LEFT JOIN sites s ON s.id = u.site_id
     WHERE u.id = $1`,
    [userId]
  );
  const old = found.rows[0];
  if (!old) return { error: "Unknown user." };

  const sameSite = (old.site_id ?? null) === form.siteId;
  if (old.name === form.fullName && old.email === form.email && old.role === form.role && sameSite) {
    return { success: "No changes." };
  }

  // Role or hospital changed = permissions changed = log them out everywhere
  const accessChanged = old.role !== form.role || !sameSite;

  try {
    await pool.query(
      `UPDATE users
       SET name = $1, email = $2, role = $3, site_id = $4,
           session_version = session_version + CASE WHEN $5::boolean THEN 1 ELSE 0 END
       WHERE id = $6`,
      [form.fullName, form.email, form.role, form.siteId, accessChanged, userId]
    );
  } catch (err) {
    if ((err as { code?: string }).code === "23505") return { error: "Another user already has this email." };
    throw err;
  }

  await logAudit({
    userId: admin.id,
    tableName: "users",
    recordId: userId,
    action: "update",
    oldValue: `${old.name}, ${old.email}${old.hospital_name ? ", " + old.hospital_name : ""}`,
    newValue:
      `${form.fullName}, ${form.email}${form.hospital ? ", " + form.hospital : ""}` +
      (accessChanged ? " (access changed, logged out everywhere)" : ""),
  });

  revalidatePath("/users");
  revalidatePath("/sites");
  revalidatePath("/dashboard");
  return { success: "Saved." };
}

// ── Reset someone's password (logs them out everywhere) ──
export async function resetPassword(prev: ResetState, formData: FormData): Promise<ResetState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Only admins can reset passwords." };

  const userId = Number(formData.get("userId"));
  if (!userId) return { error: "Unknown user." };
  if (userId === admin.id) return { error: "Use Change password for your own account." };

  const tempPassword = makeTempPassword();
  const hash = await bcrypt.hash(tempPassword, 12);
  const updated = await pool.query(
    `UPDATE users
     SET password_hash = $1, must_change_password = true, failed_logins = 0, locked_until = NULL,
         session_version = session_version + 1
     WHERE id = $2
     RETURNING name`,
    [hash, userId]
  );
  if (!updated.rows[0]) return { error: "Unknown user." };

  await logAudit({
    userId: admin.id,
    tableName: "users",
    recordId: userId,
    action: "password_reset",
    newValue: `${updated.rows[0].name}: temporary password issued, all sessions logged out`,
  });

  revalidatePath("/users");
  return { tempPassword };
}

// ── Deactivate / reactivate (never delete: history must stay) ──
export async function setUserActive(formData: FormData) {
  const admin = await requireAdmin();
  if (!admin) return;

  const userId = Number(formData.get("userId"));
  const makeActive = formData.get("active") === "true";
  if (!userId || userId === admin.id) return; // admins can't deactivate themselves

  const updated = await pool.query(
    `UPDATE users SET active = $1, session_version = session_version + 1
     WHERE id = $2 AND active <> $1
     RETURNING name`,
    [makeActive, userId]
  );
  if (!updated.rows[0]) return;

  await logAudit({
    userId: admin.id,
    tableName: "users",
    recordId: userId,
    action: makeActive ? "reactivate" : "deactivate",
    oldValue: makeActive ? "deactivated" : "active",
    newValue: makeActive
      ? `${updated.rows[0].name} reactivated`
      : `${updated.rows[0].name} deactivated (logged out everywhere)`,
  });

  revalidatePath("/users");
  revalidatePath("/sites");
  revalidatePath("/dashboard");
}