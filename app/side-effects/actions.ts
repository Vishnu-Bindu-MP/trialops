"use server";

import { revalidatePath } from "next/cache";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export type SideEffectFormState = { error?: string; success?: string };

const SEVERITIES = ["mild", "moderate", "serious"];

export async function reportSideEffect(
  prev: SideEffectFormState,
  formData: FormData
): Promise<SideEffectFormState> {
  // 1. Who is doing this? Viewers can only look.
  const user = await getCurrentUser();
  if (!user) return { error: "Please log in first." };
  if (user.role === "viewer") return { error: "Viewers have read-only access and can't report side effects." };

  // 2. Read and check the form
  const subjectId = Number(formData.get("subjectId"));
  const severity = String(formData.get("severity") ?? "");
  const description = String(formData.get("description") ?? "").trim();

  if (!subjectId) return { error: "Please choose a patient." };
  if (!SEVERITIES.includes(severity)) return { error: "Please choose a severity." };
  if (description.length < 5) return { error: "Please describe the side effect (at least 5 characters)." };
  if (description.length > 300) return { error: "Please keep the description under 300 characters." };

  // 3. Does the patient exist, and is it at the coordinator's own hospital?
  const found = await pool.query("SELECT id, site_id, subject_code FROM subjects WHERE id = $1", [subjectId]);
  const patient = found.rows[0];
  if (!patient) return { error: "That patient doesn't exist." };
  if (user.role === "coordinator" && patient.site_id !== user.site_id) {
    return { error: "Coordinators can only report side effects for their own hospital's patients." };
  }

  // 4. Save it
  const inserted = await pool.query(
    `INSERT INTO adverse_events (subject_id, description, severity, reported_on)
     VALUES ($1, $2, $3, NOW())
     RETURNING id`,
    [subjectId, description, severity]
  );

  // 5. Record it in the audit trail
  await logAudit({
    userId: user.id,
    tableName: "adverse_events",
    recordId: inserted.rows[0].id,
    action: "create",
    newValue: `${patient.subject_code}: ${description} (${severity})`,
  });

  // 6. Refresh every page that shows side effects
  revalidatePath("/side-effects");
  revalidatePath("/dashboard");
  revalidatePath("/patients");

  return {
    success:
      severity === "serious"
        ? `Serious side effect for ${patient.subject_code} saved. It is now flagged on the dashboard for safety review.`
        : `Side effect for ${patient.subject_code} saved.`,
  };
}