"use server";

import { revalidatePath } from "next/cache";
import { pool } from "@/lib/db";

export type FormState = { error?: string; success?: string };

export async function addPatient(prev: FormState, formData: FormData): Promise<FormState> {
  // 1. Read what the user typed
  const siteId = Number(formData.get("siteId"));
  const age = Number(formData.get("age"));
  const gender = String(formData.get("gender") ?? "");

  // 2. Check it (validation)
  if (!siteId) return { error: "Please choose a hospital." };
  if (!Number.isInteger(age) || age < 18 || age > 80) {
    return { error: "Age must be a whole number between 18 and 80." };
  }
  if (gender !== "M" && gender !== "F") return { error: "Please choose a gender." };

  // 3. Work out the next patient code (S-096, S-097...)
  const next = await pool.query(`
    SELECT COALESCE(MAX(CAST(SUBSTRING(subject_code FROM 3) AS INTEGER)), 0) + 1 AS next
    FROM subjects
  `);
  const code = "S-" + String(next.rows[0].next).padStart(3, "0");

  // 4. Save it safely
  await pool.query(
    `INSERT INTO subjects (site_id, subject_code, age, gender, status)
     VALUES ($1, $2, $3, $4, 'screening')`,
    [siteId, code, age, gender]
  );

  // 5. Tell the page to show fresh data
  revalidatePath("/patients");
  return { success: `Patient ${code} added.` };
}