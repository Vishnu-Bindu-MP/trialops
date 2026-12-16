"use server";

import { revalidatePath } from "next/cache";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export type FormState = { error?: string; success?: string };

const ALLOWED_STATUSES = ["screening", "enrolled", "withdrawn"];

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

  // Only trials that are recruiting (active) can take new patients
  const trial = await pool.query(
    `SELECT t.name, t.status FROM sites s JOIN trials t ON t.id = s.trial_id WHERE s.id = $1`,
    [siteId]
  );
  if (!trial.rows[0]) return { error: "That hospital doesn't exist." };
  if (trial.rows[0].status !== "active") {
    const label = trial.rows[0].status === "on_hold" ? "on hold" : "completed";
    return { error: `${trial.rows[0].name} is ${label}, so new patients can't be added.` };
  }

  const next = await pool.query(`
    SELECT COALESCE(MAX(CAST(SUBSTRING(subject_code FROM 3) AS INTEGER)), 0) + 1 AS next
    FROM subjects
  `);
  const code = "S-" + String(next.rows[0].next).padStart(3, "0");

  const inserted = await pool.query(
    `INSERT INTO subjects (site_id, subject_code, age, gender, status)
     VALUES ($1, $2, $3, $4, 'screening')
     RETURNING id`,
    [siteId, code, age, gender]
  );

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

export async function updatePatientStatus(formData: FormData) {
  // 1. Who is doing this?
  const user = await getCurrentUser();
  if (!user || user.role === "viewer") return;

  // 2. What do they want to change?
  const patientId = Number(formData.get("patientId"));
  const newStatus = String(formData.get("status") ?? "");
  if (!ALLOWED_STATUSES.includes(newStatus)) return;

  // 3. Find the patient as it is now (the "old value")
  const found = await pool.query(
    "SELECT id, site_id, subject_code, status FROM subjects WHERE id = $1",
    [patientId]
  );
  const patient = found.rows[0];
  if (!patient) return;

  // 4. Coordinators can only change their own hospital's patients
  if (user.role === "coordinator" && patient.site_id !== user.site_id) return;

  // 5. Nothing changed? Do nothing.
  if (patient.status === newStatus) return;

  // 6. Save the change
  await pool.query("UPDATE subjects SET status = $1 WHERE id = $2", [newStatus, patientId]);

  // 7. Record old → new in the audit trail
  await logAudit({
    userId: user.id,
    tableName: "subjects",
    recordId: patientId,
    action: "update",
    oldValue: `${patient.subject_code} status: ${patient.status}`,
    newValue: `${patient.subject_code} status: ${newStatus}`,
  });

  revalidatePath("/patients");
  revalidatePath("/sites");
}