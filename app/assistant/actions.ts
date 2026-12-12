"use server";

import { generateText } from "ai";
import { google } from "@ai-sdk/google";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export type ChatMessage = { role: "user" | "assistant"; content: string };

// Which Gemini model to use ("latest flash" = fast and on the free tier)
const MODEL = process.env.GEMINI_MODEL ?? "gemini-flash-latest";

const SYSTEM_PROMPT = `You are the TrialOps Assistant, a helpful guide inside a demo
clinical trial management app. TrialOps tracks trials, sites (hospitals), subjects
(patients), visits, adverse events (side effects), support tickets with P1-P4 priorities
and SLA deadlines (P1 critical = 4 hours, P2 high = 8 hours, P3 medium = 24 hours,
P4 low = 72 hours), and an audit trail. Users are admins, coordinators (who see only
their own hospital) and viewers (read-only).

Answer questions about how the app works and explain clinical trial and IT support
terms in simple, friendly language. Keep answers short (under 120 words).
You cannot see the app's live data yet. If asked about specific numbers, say that
the Analytics Agent can answer data questions. Never give medical advice.
Reply in plain text only. Do not use Markdown: no asterisks, no # headings.`;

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

  // 3. Protect the free quota: max 200 AI questions per day for the whole app
  const usage = await pool.query(
    `SELECT COUNT(*) AS count FROM agent_logs WHERE created_at > NOW() - INTERVAL '1 day'`
  );
  if (Number(usage.rows[0].count) >= 200) {
    return { error: "Daily AI limit reached. Please try again tomorrow." };
  }

  try {
    // 4. Ask Gemini (with the last few messages so it remembers the conversation)
    const { text } = await generateText({
      model: google(MODEL),
      system: SYSTEM_PROMPT,
      messages: [...history.slice(-6), { role: "user", content: q }],
    });

    // 5. Record it in agent_logs (so we can see what the AI was asked)
    await pool.query(
      `INSERT INTO agent_logs (agent, user_message, result) VALUES ($1, $2, $3)`,
      ["assistant", `${user.name}: ${q}`, text]
    );

        // Remove leftover Markdown bold/italic stars, just in case
    const cleanText = text.replace(/\*\*(.*?)\*\*/g, "$1").replace(/\*(.*?)\*/g, "$1");
    return { answer: cleanText };
  } catch (err) {
    console.error("AI error:", err);
    return { error: "The AI service isn't available right now. Please try again in a minute." };
  }
}