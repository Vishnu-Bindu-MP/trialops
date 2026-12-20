"use server";

import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { generateTextSafely, PRIMARY_MODEL } from "@/lib/ai";

export type ChatMessage = { role: "user" | "assistant"; content: string };

// Simple Q&A uses the lighter model first (its own free quota),
// and the smarter model only as a backup if the light one is busy.
const ASSISTANT_MODEL = process.env.ASSISTANT_MODEL ?? "gemini-flash-lite-latest";

const SYSTEM_PROMPT = `You are the TrialOps Assistant, a friendly guide inside a demo
clinical trial management app. Answer questions about how the app works and explain
clinical trial and IT support terms in simple language.

FACTS ABOUT TRIALOPS (use these, never guess):
- TrialOps tracks trials, sites (hospitals), subjects (patients), visits,
  adverse events (side effects), support tickets and an audit trail.
- Roles: Admin (sees and manages everything), Coordinator (hospital staff, sees only
  their own hospital's patients), Viewer (read-only, cannot change anything).
- Ticket priorities and SLA deadlines:
  P1 Critical = 4 hours (system down for everyone)
  P2 High = 8 hours (one user is blocked)
  P3 Medium = 24 hours (something is wrong but work can continue)
  P4 Low = 72 hours (small issue or suggestion)
- Ticket statuses: Open, In progress, Resolved.
- AI features: the AI Assistant (you) explains things; the Analytics Agent answers
  data questions by writing safe read-only SQL; the Support Agent diagnoses tickets
  and suggests fixes that an admin must approve.

GLOSSARY:
- Screening: a patient is being checked to see if they can join the trial.
- Enrolled: the patient has officially joined the trial.
- Withdrawn: the patient has left the trial.
- Visit: a scheduled check-up (status: scheduled, done or missed).
- Adverse event: any side effect a patient reports (mild, moderate or serious).
- Audit trail: a permanent record of who changed what and when. Required in
  clinical trials (for example by FDA 21 CFR Part 11) so data can't be secretly changed.
- SLA: Service Level Agreement, the promised time to fix a ticket.

ANSWER RULES:
- Keep answers short (under 120 words) and friendly.
- When listing priorities, statuses or roles, always include ALL of them.
- Write numbers as digits (4 hours, not four hours).
- Plain text only. No Markdown: no asterisks, no # headings.
- You cannot see live data. For numbers (how many patients, which hospital is behind),
  say that the Analytics Agent can answer data questions.
- Never give medical advice.

EXAMPLE:
Q: What is a P2 ticket?
A: P2 means High priority: one user is blocked but the system is still running.
It must be fixed within 8 hours. For example, a coordinator can't open a patient's
visit form while the patient is waiting.`;

export async function askAssistant(
  history: ChatMessage[],
  question: string
): Promise<{ answer?: string; error?: string }> {
  // 1. Only logged-in users
  const user = await getCurrentUser();
  if (!user) return { error: "Please log in first." };

  // 2. Check the question
  const q = question.trim();
  if (!q) return { error: "Please type a question." };
  if (q.length > 500) return { error: "Please keep questions under 500 characters." };

  // 3. Protect the free quota: max 15 Assistant questions per day
  const usage = await pool.query(
    `SELECT COUNT(*) AS count FROM agent_logs
     WHERE agent = 'assistant' AND created_at > NOW() - INTERVAL '1 day'`
  );
  if (Number(usage.rows[0].count) >= 15) {
    return { error: "Daily AI limit reached. Please try again tomorrow." };
  }

  try {
    // 4. Ask Gemini (with the last few messages so it remembers the conversation).
    //    Time-limited (20 s per try), backup model if busy (fix for D-15).
    const { text } = await generateTextSafely(
      {
        temperature: 0.3,
        system: SYSTEM_PROMPT,
        messages: [...history.slice(-6), { role: "user", content: q }],
      },
      { models: [ASSISTANT_MODEL, PRIMARY_MODEL], timeoutMs: 20_000 }
    );

    // 5. Remove leftover Markdown stars, just in case
    const cleanText = text.replace(/\*\*(.*?)\*\*/g, "$1").replace(/\*(.*?)\*/g, "$1").trim();

    // 6. Record it in agent_logs
    await pool.query(
      `INSERT INTO agent_logs (agent, user_message, result) VALUES ($1, $2, $3)`,
      ["assistant", `${user.name}: ${q}`, cleanText]
    );

    return { answer: cleanText };
  } catch (err) {
    console.error("AI error:", err);
    return { error: "The AI service is busy right now. Please try again in a minute." };
  }
}