"use server";

import { revalidatePath } from "next/cache";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { VISIT_TYPES } from "./visitTypes";

export type ScheduleState = { error?: string; success?: string };

const VISIT_STATUSES = ["scheduled", "done", "missed"];

function refresh() {
  revalidatePath("/visits");
  revalidatePath("/dashboard");
  revalidatePath("/patients");
}

// ── Mark a visit as scheduled / done / missed ──
export async function updateVisitStatus(formData: FormData) {
  const user = await getCurrentUser();
  if (!user || user.role === "viewer") return;

  const visitId = Number(formData.get("visitId"));
  const newStatus = String(formData.get("status") ?? "");
  if (!VISIT_STATUSES.includes(newStatus)) return;

  const found = await pool.query(
    `SELECT v.id, v.status, v.visit_type, sub.subject_code, sub.site_id
     FROM visits v JOIN subjects sub ON sub.id = v.subject_id
     WHERE v.id = $1`,
    [visitId]
  );
  const visit = found.rows[0];
  if (!visit) return;

  // Coordinators can only change their own hospital's visits
  if (user.role === "coordinator" && visit.site_id !== user.site_id) return;
  if (visit.status === newStatus) return;

  await pool.query("UPDATE visits SET status = $1 WHERE id = $2", [newStatus, visitId]);
  await logAudit({
    userId: user.id,
    tableName: "visits",
    recordId: visitId,
    action: "update",
    oldValue: `${visit.subject_code} ${visit.visit_type}: ${visit.status}`,
    newValue: `${visit.subject_code} ${visit.visit_type}: ${newStatus}`,
  });
  refresh();
}

// ── Schedule a new visit ──
export async function scheduleVisit(prev: ScheduleState, formData: FormData): Promise<ScheduleState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please log in first." };
  if (user.role === "viewer") return { error: "Viewers have read-only access and can't schedule visits." };

  const subjectId = Number(formData.get("subjectId"));
  const visitType = String(formData.get("visitType") ?? "");
  const dateText = String(formData.get("visitDate") ?? "");

  if (!subjectId) return { error: "Please choose a patient." };
  if (!VISIT_TYPES.includes(visitType)) return { error: "Please choose a visit type." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateText)) return { error: "Please choose a date." };

  const days = (new Date(dateText + "T00:00:00Z").getTime() - Date.now()) / 86_400_000;
  if (Number.isNaN(days) || days < -365 || days > 365) {
    return { error: "The date must be within one year of today." };
  }

  const found = await pool.query("SELECT id, site_id, subject_code, status FROM subjects WHERE id = $1", [subjectId]);
  const patient = found.rows[0];
  if (!patient) return { error: "That patient doesn't exist." };
  if (user.role === "coordinator" && patient.site_id !== user.site_id) {
    return { error: "Coordinators can only schedule visits for their own hospital." };
  }
  if (patient.status === "withdrawn") {
    return { error: `${patient.subject_code} has withdrawn from the trial, so no new visits can be scheduled.` };
  }

  const inserted = await pool.query(
    `INSERT INTO visits (subject_id, visit_date, visit_type, status)
     VALUES ($1, $2::date, $3, 'scheduled')
     RETURNING id`,
    [subjectId, dateText, visitType]
  );

  await logAudit({
    userId: user.id,
    tableName: "visits",
    recordId: inserted.rows[0].id,
    action: "create",
    newValue: `${patient.subject_code} ${visitType} scheduled for ${dateText}`,
  });
  refresh();
  return { success: `${visitType} scheduled for ${patient.subject_code} on ${dateText}.` };
}