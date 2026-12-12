"use server";

import { revalidatePath } from "next/cache";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export type FormState = { error?: string; success?: string };

export async function addPatient(prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please log in first." };
  if (user.role === "viewer") {
    return { error: "Viewers have read-only access and can't add patients." };
  }

  const siteId = Number(formData.get("siteId"));
  const age = Number(formData.get("age"));
  const gender = String(formData.get("gender") ?? "");

  if (user.role === "coordinator" && siteId !== user.site_id) {
    return { error: "Coordinators can only add patients to their own hospital." };
  }

  if (!siteId) return { error: "Please choose a hospital." };
  if (!Number.isInteger(age) || age < 18 || age > 80) {
    return { error: "Age must be a whole number between 18 and 80." };
  }
  if (gender !== "M" && gender !== "F") return { error: "Please choose a gender." };

  const next = await pool.query(`
    SELECT COALESCE(MAX(CAST(SUBSTRING(subject_code FROM 3) AS INTEGER)), 0) + 1 AS next
    FROM subjects
  `);
  const code = "S-" + String(next.rows[0].next).padStart(3, "0");

  // Save, and get the new row's id back
  const inserted = await pool.query(
    `INSERT INTO subjects (site_id, subject_code, age, gender, status)
     VALUES ($1, $2, $3, $4, 'screening')
     RETURNING id`,
    [siteId, code, age, gender]
  );

  // Record it in the audit trail
  await logAudit({
    userId: user.id,
    tableName: "subjects",
    recordId: inserted.rows[0].id,
    action: "create",
    newValue: `${code}, age ${age}, ${gender}, status screening`,
  });

  revalidatePath("/patients");
  return { success: `Patient ${code} added.` };
}