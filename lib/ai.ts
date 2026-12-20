import { generateText } from "ai";
import { google } from "@ai-sdk/google";

// One shared way to call Gemini, used by every AI feature.
// Fix for defect D-15: an AI request could hang until Vercel's 300-second timeout.
// Now: each try is limited (default 45 s). If Gemini is busy or slow, we try a
// lighter backup model once. If that also fails, the caller shows a friendly message.

export const PRIMARY_MODEL = process.env.GEMINI_MODEL ?? "gemini-flash-latest";
export const BACKUP_MODEL = process.env.GEMINI_BACKUP_MODEL ?? "gemini-flash-lite-latest";

type GenerateOptions = Parameters<typeof generateText>[0];

export async function generateTextSafely(
  options: Omit<GenerateOptions, "model" | "abortSignal" | "maxRetries">,
  settings: { models?: string[]; timeoutMs?: number } = {}
) {
  const models = settings.models ?? [PRIMARY_MODEL, BACKUP_MODEL];
  const timeoutMs = settings.timeoutMs ?? 45_000;
  let lastError: unknown;

  for (const modelName of models) {
    try {
      return await generateText({
        ...options,
        model: google(modelName),
        maxRetries: 0, // we do our own "try the backup model" instead
        abortSignal: AbortSignal.timeout(timeoutMs), // never wait longer than this
      } as GenerateOptions);
    } catch (err) {
      lastError = err;
      console.warn(`AI model "${modelName}" failed, trying the next one if any:`, err);
    }
  }

  throw lastError;
}