"use server";

import { revalidatePath } from "next/cache";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export type SetupState = { error?: string; success?: string };

const TRIAL_STATUSES = ["active", "on_hold", "completed"];

async function requireAdmin() {
  const user = await getCurrentUser();
  return user && user.role === "admin" ? user : null;
}

function refresh() {
  revalidatePath("/trials");
  revalidatePath("/sites");
  revalidatePath("/dashboard");
  revalidatePath("/patients");
}

function wholeNumber(value: FormDataEntryValue | null, min: number, max: number): number | null {
  const n = Number(value);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}

// ── Trials ──
function readTrialForm(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const drug = String(formData.get("drug") ?? "").trim();
  const target = wholeNumber(formData.get("target"), 1, 10000);
  if (name.length < 3 || name.length > 80) return { error: "Trial name must be 3–80 characters." };
  if (drug.length < 2 || drug.length > 60) return { error: "Drug name must be 2–60 characters." };
  if (target === null) return { error: "Target patients must be a whole number from 1 to 10,000." };
  return { name, drug, target };
}

export async function createTrial(prev: SetupState, formData: FormData): Promise<SetupState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Only admins can add trials." };

  const form = readTrialForm(formData);
  if ("error" in form) return { error: form.error };

  const duplicate = await pool.query("SELECT 1 FROM trials WHERE LOWER(name) = LOWER($1)", [form.name]);
  if (duplicate.rows[0]) return { error: "A trial with this name already exists." };

  const inserted = await pool.query(
    `INSERT INTO trials (name, drug_name, target_patients, status)
     VALUES ($1, $2, $3, 'active') RETURNING id`,
    [form.name, form.drug, form.target]
  );
  await logAudit({
    userId: admin.id,
    tableName: "trials",
    recordId: inserted.rows[0].id,
    action: "create",
    newValue: `${form.name} (${form.drug}), target ${form.target} patients, active`,
  });
  refresh();
  return { success: `${form.name} was added. Now add its hospitals.` };
}

export async function updateTrial(prev: SetupState, formData: FormData): Promise<SetupState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Only admins can edit trials." };

  const trialId = Number(formData.get("trialId"));
  const form = readTrialForm(formData);
  if ("error" in form) return { error: form.error };
  const status = String(formData.get("status") ?? "");
  if (!TRIAL_STATUSES.includes(status)) return { error: "Please choose a status." };

  const found = await pool.query("SELECT name, drug_name, target_patients, status FROM trials WHERE id = $1", [trialId]);
  const old = found.rows[0];
  if (!old) return { error: "Unknown trial." };

  const duplicate = await pool.query(
    "SELECT 1 FROM trials WHERE LOWER(name) = LOWER($1) AND id <> $2",
    [form.name, trialId]
  );
  if (duplicate.rows[0]) return { error: "Another trial already has this name." };

  if (old.name === form.name && old.drug_name === form.drug && old.target_patients === form.target && old.status === status) {
    return { success: "No changes." };
  }

  await pool.query(
    "UPDATE trials SET name = $1, drug_name = $2, target_patients = $3, status = $4 WHERE id = $5",
    [form.name, form.drug, form.target, status, trialId]
  );
  await logAudit({
    userId: admin.id,
    tableName: "trials",
    recordId: trialId,
    action: "update",
    oldValue: `${old.name} (${old.drug_name}), target ${old.target_patients}, ${old.status}`,
    newValue: `${form.name} (${form.drug}), target ${form.target}, ${status}`,
  });
  refresh();
  return { success: "Saved." };
}

// ── Hospitals (sites) ──
function readSiteForm(formData: FormData) {
  const name = String(formData.get("hospitalName") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const target = wholeNumber(formData.get("target"), 1, 1000);
  if (name.length < 3 || name.length > 80) return { error: "Hospital name must be 3–80 characters." };
  if (city.length < 2 || city.length > 60) return { error: "City must be 2–60 characters." };
  if (target === null) return { error: "Enrollment target must be a whole number from 1 to 1,000." };
  return { name, city, target };
}

export async function createSite(prev: SetupState, formData: FormData): Promise<SetupState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Only admins can add hospitals." };

  const trialId = Number(formData.get("trialId"));
  const form = readSiteForm(formData);
  if ("error" in form) return { error: form.error };

  const trial = (await pool.query("SELECT name, status FROM trials WHERE id = $1", [trialId])).rows[0];
  if (!trial) return { error: "Please choose a trial." };
  if (trial.status === "completed") return { error: `${trial.name} is completed, so no hospitals can be added.` };

  const duplicate = await pool.query(
    "SELECT 1 FROM sites WHERE trial_id = $1 AND LOWER(hospital_name) = LOWER($2)",
    [trialId, form.name]
  );
  if (duplicate.rows[0]) return { error: "This hospital is already in that trial." };

  const inserted = await pool.query(
    `INSERT INTO sites (trial_id, hospital_name, city, enrollment_target)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    [trialId, form.name, form.city, form.target]
  );
  await logAudit({
    userId: admin.id,
    tableName: "sites",
    recordId: inserted.rows[0].id,
    action: "create",
    newValue: `${form.name}, ${form.city} (${trial.name}), target ${form.target}`,
  });
  refresh();
  return { success: `${form.name} was added. Assign a coordinator on the Users page.` };
}

export async function updateSite(prev: SetupState, formData: FormData): Promise<SetupState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Only admins can edit hospitals." };

  const siteId = Number(formData.get("siteId"));
  const form = readSiteForm(formData);
  if ("error" in form) return { error: form.error };

  const found = await pool.query(
    `SELECT s.hospital_name, s.city, s.enrollment_target,
            (SELECT COUNT(*) FROM subjects sub WHERE sub.site_id = s.id AND sub.status = 'enrolled')::int AS enrolled
     FROM sites s WHERE s.id = $1`,
    [siteId]
  );
  const old = found.rows[0];
  if (!old) return { error: "Unknown hospital." };

  // The target can't be lower than the patients already enrolled
  if (form.target < old.enrolled) {
    return { error: `The target can't be lower than the ${old.enrolled} patients already enrolled.` };
  }

  if (old.hospital_name === form.name && old.city === form.city && old.enrollment_target === form.target) {
    return { success: "No changes." };
  }

  await pool.query(
    "UPDATE sites SET hospital_name = $1, city = $2, enrollment_target = $3 WHERE id = $4",
    [form.name, form.city, form.target, siteId]
  );
  await logAudit({
    userId: admin.id,
    tableName: "sites",
    recordId: siteId,
    action: "update",
    oldValue: `${old.hospital_name}, ${old.city}, target ${old.enrollment_target}`,
    newValue: `${form.name}, ${form.city}, target ${form.target}`,
  });
  refresh();
  return { success: "Saved." };
}