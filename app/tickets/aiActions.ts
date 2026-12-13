"use server";

import { generateText, tool, isStepCount } from "ai";
import { google } from "@ai-sdk/google";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { runReadOnlySql } from "@/lib/readOnlySql";

// Agents use the smarter model
const MODEL = process.env.GEMINI_MODEL ?? "gemini-flash-latest";

export type FixProposal = {
  diagnosis: string;
  actionType: "assign_site" | "update_subject_age" | "none";
  userId?: number;
  siteId?: number;
  subjectCode?: string;
  newAge?: number;
  fixSummary: string;
};

const SYSTEM_PROMPT = `You are the TrialOps Support Agent. You investigate support tickets
for a demo clinical trial app and propose ONE fix for a human admin to approve.

How to work:
1. Read the ticket and the details of the user who raised it.
2. Investigate with the runSql tool (read-only SELECT queries, one per call, no semicolons).
   Always verify facts before proposing: look up ids by name, check current values.
3. Call the proposeFix tool exactly once with your diagnosis and fix.

Known problems and their fixes:
- A coordinator can't see patients: usually their users.site_id is NULL or wrong.
  Fix: actionType "assign_site" with userId and the correct sites.id (look it up by hospital_name).
- A patient's age is wrong: Fix: actionType "update_subject_age" with subjectCode
  (e.g. 'S-002') and newAge (must be 18-80). Check the current age first.
- Anything else: actionType "none", and explain in fixSummary what a human should check.
Never invent ids. Never propose any other kind of change.

Database tables (PostgreSQL):
- sites(id, trial_id, hospital_name, city, enrollment_target)
- subjects(id, site_id, subject_code, age, gender, status)
- users(id, name, email, role 'admin'|'coordinator'|'viewer', site_id)
- tickets(id, raised_by, assigned_to, title, description, priority, status, sla_due)
- visits(id, subject_id, visit_date, visit_type, status)
- adverse_events(id, subject_id, description, severity, reported_on)

Write in plain text (no Markdown).`;

// ── 1. Investigate a ticket and save a proposed fix (changes NOTHING else) ──
export async function diagnoseTicket(formData: FormData) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "admin") return;

  const ticketId = Number(formData.get("ticketId"));
  const found = await pool.query(
    `SELECT t.id, t.title, t.description, t.priority, t.status,
            u.id AS user_id, u.name AS user_name, u.role AS user_role, u.site_id AS user_site_id
     FROM tickets t
     JOIN users u ON u.id = t.raised_by
     WHERE t.id = $1`,
    [ticketId]
  );
  const ticket = found.rows[0];
  if (!ticket || ticket.status === "resolved") return;

  // Protect the free AI quota: max 15 Support diagnoses per day
  const usage = await pool.query(
    `SELECT COUNT(*) AS count FROM agent_logs
     WHERE agent = 'support' AND created_at > NOW() - INTERVAL '1 day'`
  );
  if (Number(usage.rows[0].count) >= 15) {
    await saveWarning(ticketId, "Daily AI limit reached for today.");
    revalidatePath("/tickets");
    return;
  }

  const queries: string[] = [];
  let proposal: FixProposal | null = null;

  const prompt = `Ticket #${ticket.id} (${ticket.priority}): ${ticket.title}
Description: ${ticket.description}
Raised by: user id ${ticket.user_id}, name "${ticket.user_name}", role ${ticket.user_role},
site_id ${ticket.user_site_id ?? "NULL (no hospital assigned)"}`;

  try {
    const { text } = await generateText({
      model: google(MODEL),
      maxRetries: 1,
      system: SYSTEM_PROMPT,
      prompt,
      tools: {
        runSql: tool({
          description: "Run ONE read-only PostgreSQL SELECT query to investigate.",
          inputSchema: z.object({
            query: z.string().describe("A single SELECT query, no semicolon"),
          }),
          execute: async ({ query }) => {
            queries.push(query);
            return await runReadOnlySql(query);
          },
        }),
        proposeFix: tool({
          description: "Save your diagnosis and ONE proposed fix for a human admin to approve.",
          inputSchema: z.object({
            diagnosis: z.string().describe("What is wrong and why, in 1-3 sentences"),
            actionType: z.enum(["assign_site", "update_subject_age", "none"]),
            userId: z.number().optional().describe("For assign_site: the user to fix"),
            siteId: z.number().optional().describe("For assign_site: the correct sites.id"),
            subjectCode: z.string().optional().describe("For update_subject_age, e.g. S-002"),
            newAge: z.number().optional().describe("For update_subject_age: the correct age"),
            fixSummary: z.string().describe("Plain-English description of the fix for the admin"),
          }),
          execute: async (input) => {
            proposal = input; // only SAVED, never applied here
            return { saved: true };
          },
        }),
      },
      stopWhen: isStepCount(8),
    });

    const finalProposal: FixProposal = proposal ?? {
      diagnosis: text || "The agent could not reach a diagnosis.",
      actionType: "none",
      fixSummary: "No automatic fix. Please investigate manually.",
    };

    // Save the suggestion on the ticket (as JSON text)
    await pool.query("UPDATE tickets SET ai_suggestion = $1 WHERE id = $2", [
      JSON.stringify(finalProposal),
      ticketId,
    ]);

    // Log what the agent did
    await pool.query(
      `INSERT INTO agent_logs (agent, user_message, tool_called, result) VALUES ($1, $2, $3, $4)`,
      [
        "support",
        `${admin.name}: diagnose ticket #${ticketId}`,
        queries.length ? queries.join("\n---\n") : null,
        JSON.stringify(finalProposal),
      ]
    );
  } catch (err) {
    console.error("Support agent error:", err);
    await saveWarning(
      ticketId,
      "The AI agent couldn't finish (the AI service may be busy or rate-limited)."
    );
  }

  revalidatePath("/tickets");
}

// ── 2. Admin approves: re-check everything, then apply ONLY whitelisted fixes ──
export async function applyAiFix(formData: FormData) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "admin") return;

  const ticketId = Number(formData.get("ticketId"));
  const found = await pool.query("SELECT id, status, ai_suggestion FROM tickets WHERE id = $1", [ticketId]);
  const ticket = found.rows[0];
  if (!ticket?.ai_suggestion || ticket.status === "resolved") return;

  let s: FixProposal;
  try {
    s = JSON.parse(ticket.ai_suggestion);
  } catch {
    return;
  }

  // BUG FIX (found in UAT): if the data is already correct, don't write a
  // pointless "25 → 25" change. Just close the ticket and say so.
  let alreadyFixed = false;

  if (s.actionType === "assign_site") {
    const target = (await pool.query("SELECT id, name, role, site_id FROM users WHERE id = $1", [s.userId])).rows[0];
    const site = (await pool.query("SELECT id, hospital_name FROM sites WHERE id = $1", [s.siteId])).rows[0];
    if (!target || !site || target.role !== "coordinator") return;

    if (target.site_id === site.id) {
      alreadyFixed = true;
    } else {
      await pool.query("UPDATE users SET site_id = $1 WHERE id = $2", [site.id, target.id]);
      await logAudit({
        userId: admin.id,
        tableName: "users",
        recordId: target.id,
        action: "update",
        oldValue: `${target.name} site: ${target.site_id ?? "none"}`,
        newValue: `${target.name} site: ${site.id} (${site.hospital_name}) [AI fix approved]`,
      });
    }
  } else if (s.actionType === "update_subject_age") {
    const subject = (
      await pool.query("SELECT id, subject_code, age FROM subjects WHERE subject_code = $1", [s.subjectCode])
    ).rows[0];
    const newAge = Number(s.newAge);
    if (!subject || !Number.isInteger(newAge) || newAge < 18 || newAge > 80) return;

    if (subject.age === newAge) {
      alreadyFixed = true;
    } else {
      await pool.query("UPDATE subjects SET age = $1 WHERE id = $2", [newAge, subject.id]);
      await logAudit({
        userId: admin.id,
        tableName: "subjects",
        recordId: subject.id,
        action: "update",
        oldValue: `${subject.subject_code} age: ${subject.age}`,
        newValue: `${subject.subject_code} age: ${newAge} [AI fix approved]`,
      });
    }
  } else {
    return; // "none" → nothing to apply
  }

  // Mark the ticket resolved
  await pool.query(
    "UPDATE tickets SET status = 'resolved', assigned_to = COALESCE(assigned_to, $1) WHERE id = $2",
    [admin.id, ticketId]
  );
  await logAudit({
    userId: admin.id,
    tableName: "tickets",
    recordId: ticketId,
    action: "update",
    oldValue: `Ticket #${ticketId} status: ${ticket.status}`,
    newValue: alreadyFixed
      ? `Ticket #${ticketId} status: resolved (fix was already in place, no data changed)`
      : `Ticket #${ticketId} status: resolved (AI fix approved)`,
  });

  revalidatePath("/tickets");
  revalidatePath("/patients");
  revalidatePath("/sites");
  revalidatePath("/dashboard");
}

// ── 3. Admin rejects the suggestion ──
export async function dismissAiFix(formData: FormData) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "admin") return;
  const ticketId = Number(formData.get("ticketId"));
  await pool.query("UPDATE tickets SET ai_suggestion = NULL WHERE id = $1", [ticketId]);
  revalidatePath("/tickets");
}

// Save a warning card on the ticket so the admin knows what happened
async function saveWarning(ticketId: number, message: string) {
  await pool.query("UPDATE tickets SET ai_suggestion = $1 WHERE id = $2", [
    JSON.stringify({
      diagnosis: `⚠️ ${message}`,
      actionType: "none",
      fixSummary: "Click Dismiss and try again later.",
    }),
    ticketId,
  ]);
}