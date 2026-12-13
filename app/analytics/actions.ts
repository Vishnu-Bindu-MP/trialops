"use server";

import { generateText, tool, isStepCount } from "ai";
import { google } from "@ai-sdk/google";
import { z } from "zod";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { runReadOnlySql } from "@/lib/readOnlySql";

export type AnalyticsResult = { answer?: string; queries?: string[]; error?: string };

// Agents use the smarter model
const MODEL = process.env.GEMINI_MODEL ?? "gemini-flash-latest";

const SYSTEM_PROMPT = `You are the TrialOps Analytics Agent. You answer questions about a
demo clinical trial database by writing PostgreSQL SELECT queries and running them
with the runSql tool.

Database tables (PostgreSQL):
- trials(id, name, drug_name, target_patients, status, created_at)
- sites(id, trial_id -> trials.id, hospital_name, city, enrollment_target)
- subjects(id, site_id -> sites.id, subject_code, age, gender 'M'/'F',
  status 'screening'|'enrolled'|'withdrawn', enrolled_at)
- visits(id, subject_id -> subjects.id, visit_date, visit_type,
  status 'scheduled'|'done'|'missed')
- adverse_events(id, subject_id -> subjects.id, description,
  severity 'mild'|'moderate'|'serious', reported_on)
- users(id, name, email, role 'admin'|'coordinator'|'viewer', site_id -> sites.id)
- tickets(id, raised_by -> users.id, assigned_to -> users.id, title, description,
  priority 'P1'|'P2'|'P3'|'P4', status 'open'|'in_progress'|'resolved', sla_due, created_at)

Rules:
- Always use the runSql tool to get real numbers. Never guess or invent data.
- Write only ONE SELECT query per tool call. No semicolons.
- "Enrolled" means subjects.status = 'enrolled'.
- Enrollment progress for a hospital = enrolled subjects / sites.enrollment_target.
- A ticket is overdue if status <> 'resolved' AND sla_due < NOW().
- If a query returns an error, fix the SQL and try again.
- Answer in plain text (no Markdown, no asterisks), short and clear, with the key numbers.
- If the question is not about TrialOps data, say you can only answer questions about TrialOps data.`;

export async function askAnalytics(question: string): Promise<AnalyticsResult> {
  // 1. Who is asking?
  const user = await getCurrentUser();
  if (!user) return { error: "Please log in first." };
  if (user.role === "coordinator") {
    return {
      error: "The Analytics Agent sees data from all hospitals, so it's only available to admins and viewers.",
    };
  }

  // 2. Check the question
  const q = question.trim();
  if (!q) return { error: "Please type a question." };
  if (q.length > 500) return { error: "Please keep questions under 500 characters." };

  // 3. Protect the free AI quota: max 15 Analytics questions per day
  const usage = await pool.query(
    `SELECT COUNT(*) AS count FROM agent_logs
     WHERE agent = 'analytics' AND created_at > NOW() - INTERVAL '1 day'`
  );
  if (Number(usage.rows[0].count) >= 15) {
    return { error: "Daily AI limit reached. Please try again tomorrow." };
  }

  // 4. Remember every SQL query the AI writes (to show the user and log it)
  const queries: string[] = [];

  try {
    const { text } = await generateText({
      model: google(MODEL),
      maxRetries: 1,
      system: SYSTEM_PROMPT,
      prompt: q,
      tools: {
        runSql: tool({
          description:
            "Run ONE read-only PostgreSQL SELECT query on the TrialOps database and get the rows back.",
          inputSchema: z.object({
            query: z.string().describe("A single PostgreSQL SELECT query, without a semicolon"),
          }),
          execute: async ({ query }) => {
            queries.push(query);
            return await runReadOnlySql(query);
          },
        }),
      },
      // Let the agent think → query → read → (maybe query again) → answer, max 5 steps
      stopWhen: isStepCount(5),
    });

    const answer = text.replace(/\*\*(.*?)\*\*/g, "$1").replace(/\*(.*?)\*/g, "$1").trim();
    if (!answer) {
      return { error: "The agent couldn't work out an answer. Try asking more simply.", queries };
    }

    // 5. Log it: question, the SQL used, and the answer
    await pool.query(
      `INSERT INTO agent_logs (agent, user_message, tool_called, result) VALUES ($1, $2, $3, $4)`,
      ["analytics", `${user.name}: ${q}`, queries.length ? queries.join("\n---\n") : null, answer]
    );

    return { answer, queries };
  } catch (err) {
    console.error("Analytics agent error:", err);
    return { error: "The AI service isn't available right now. Please try again in a minute." };
  }
}