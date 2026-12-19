import { Suspense } from "react";
import Link from "next/link";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import NewTicketForm from "./NewTicketForm";
import SubmitButton from "./SubmitButton";
import { updateTicket } from "./actions";
import { diagnoseTicket, applyAiFix, dismissAiFix, type FixProposal } from "./aiActions";
import { PageHeader, Pill, TONE, type Tone } from "../ui";
export const metadata = { title: "Tickets" };

// Priority: red only for P1, amber for P2, calm for P3/P4
const PRIORITY: Record<string, { tone: Tone; label: string }> = {
  P1: { tone: "critical", label: "P1 · Critical" },
  P2: { tone: "warn", label: "P2 · High" },
  P3: { tone: "neutral", label: "P3 · Medium" },
  P4: { tone: "neutral", label: "P4 · Low" },
};

const statusLabels: Record<string, string> = {
  open: "Open",
  in_progress: "In progress",
  resolved: "Resolved",
};

// SLA = the deadline promised for this priority
function slaBadge(slaDue: Date | null, status: string): { tone: Tone; text: string } {
  if (status === "resolved") return { tone: "good", text: "✓ Done" };
  if (!slaDue) return { tone: "neutral", text: "No deadline" };

  const hoursLeft = (new Date(slaDue).getTime() - Date.now()) / (60 * 60 * 1000);
  if (hoursLeft < 0) return { tone: "critical", text: `! Overdue by ${Math.ceil(-hoursLeft)}h` };
  if (hoursLeft < 2) return { tone: "warn", text: `▲ ${Math.ceil(hoursLeft * 60)} min left` };
  return { tone: "neutral", text: `${Math.round(hoursLeft)}h left` };
}

// Turn the saved JSON text back into an object (safely)
function parseSuggestion(raw: string | null): FixProposal | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return { diagnosis: raw, actionType: "none", fixSummary: "" };
  }
}

async function TicketsContent() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="text-ink-2">
        Please <Link href="/login" className="text-link underline">log in</Link> to view tickets.
      </p>
    );
  }

  const isAdmin = user.role === "admin";
  const raisedByFilter = isAdmin ? null : user.id;

  // Same query as before
  const tickets = await pool.query(
    `SELECT t.id, t.title, t.description, t.priority, t.status, t.sla_due, t.ai_suggestion,
            r.name AS raised_by_name, a.name AS assigned_to_name
     FROM tickets t
     JOIN users r ON r.id = t.raised_by
     LEFT JOIN users a ON a.id = t.assigned_to
     WHERE ($1::int IS NULL OR t.raised_by = $1)
     ORDER BY CASE WHEN t.status = 'resolved' THEN 1 ELSE 0 END, t.priority, t.sla_due`,
    [raisedByFilter]
  );

  const openCount = tickets.rows.filter((t) => t.status !== "resolved").length;
  const overdueCount = tickets.rows.filter(
    (t) => t.status !== "resolved" && t.sla_due && new Date(t.sla_due).getTime() < Date.now()
  ).length;

  return (
    <>
      <PageHeader
        title="Tickets"
        accent="Support"
        subtitle={`${isAdmin ? "All tickets" : "Your tickets"} · ${openCount} open · ${overdueCount} overdue · ${tickets.rows.length} total`}
      />

      <div className="grid items-start gap-4 lg:grid-cols-3">
        {/* Ticket list */}
        <section aria-label="Tickets" className="flex flex-col gap-3 lg:col-span-2">
          {tickets.rows.length === 0 && (
            <p className="rounded-md border border-line bg-card px-5 py-6 text-center text-sm text-ink-3">
              No tickets yet.
            </p>
          )}

          {tickets.rows.map((t) => {
            const sla = slaBadge(t.sla_due, t.status);
            const pr = PRIORITY[t.priority] ?? PRIORITY.P3;
            const suggestion = parseSuggestion(t.ai_suggestion);
            const isOpen = t.status !== "resolved";
            // Left edge: done = green, overdue = red, otherwise the priority colour
            const edgeTone: Tone = !isOpen ? "good" : sla.tone === "critical" ? "critical" : pr.tone;

            return (
              <article
                key={t.id}
                className={`flex flex-col gap-2 rounded-md border border-line border-l-4 ${TONE[edgeTone].edge} bg-card px-5 py-4 ${
                  isOpen ? "" : "opacity-70"
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Pill tone={pr.tone}>{pr.label}</Pill>
                  <span className="font-semibold">#{t.id} · {t.title}</span>
                  <span className="ml-auto"><Pill tone={sla.tone}>{sla.text}</Pill></span>
                </div>

                <p className="text-sm text-ink-2">{t.description}</p>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-ink-3">
                  <span>Raised by <strong className="text-ink">{t.raised_by_name}</strong></span>
                  <span>Assigned to <strong className="text-ink">{t.assigned_to_name ?? "Nobody yet"}</strong></span>

                  {isAdmin ? (
                    <form key={t.status} action={updateTicket} className="ml-auto flex items-center gap-2">
                      <input type="hidden" name="ticketId" value={t.id} />
                      <select
                        name="status"
                        defaultValue={t.status}
                        aria-label={`Status for ticket ${t.id}`}
                        className="min-h-8 rounded-md border border-line bg-card px-2 text-sm text-ink"
                      >
                        <option value="open">Open</option>
                        <option value="in_progress">In progress</option>
                        <option value="resolved">Resolved</option>
                      </select>
                      <button className="cursor-pointer rounded-md px-2 py-1 text-sm font-semibold text-link hover:bg-page">
                        Update
                      </button>
                    </form>
                  ) : (
                    <span className="ml-auto">Status <strong className="text-ink">{statusLabels[t.status]}</strong></span>
                  )}
                </div>

                {/* ── AI Support Agent (admins only) ── */}
                {isAdmin && isOpen && !suggestion && (
                  <form action={diagnoseTicket} className="pt-1">
                    <input type="hidden" name="ticketId" value={t.id} />
                    <SubmitButton
                      label="Diagnose with AI"
                      pendingLabel="Investigating… (10–20 sec)"
                      className="min-h-9 cursor-pointer rounded-md bg-ink px-3 text-sm font-semibold text-white"
                    />
                  </form>
                )}

                {isAdmin && isOpen && suggestion && (
                  <div className="mt-1 flex flex-col gap-2 rounded-md border border-line border-l-4 border-l-info-bar bg-page px-4 py-3 text-sm">
                    <p className="text-xs font-bold tracking-wide text-ink-2">AI DIAGNOSIS</p>
                    <p>{suggestion.diagnosis}</p>
                    <p>
                      <strong>Suggested fix:</strong>{" "}
                      {suggestion.actionType === "none"
                        ? `No automatic fix. ${suggestion.fixSummary}`
                        : suggestion.fixSummary}
                    </p>
                    <p className="text-xs text-ink-3">Nothing has been changed yet. An admin must approve this fix.</p>
                    <div className="flex gap-2">
                      {suggestion.actionType !== "none" && (
                        <form action={applyAiFix}>
                          <input type="hidden" name="ticketId" value={t.id} />
                          <SubmitButton
                            label="✓ Approve & apply"
                            pendingLabel="Applying…"
                            className="min-h-9 cursor-pointer rounded-md bg-good-bar px-3 text-sm font-semibold text-white"
                          />
                        </form>
                      )}
                      <form action={dismissAiFix}>
                        <input type="hidden" name="ticketId" value={t.id} />
                        <SubmitButton
                          label="Dismiss"
                          pendingLabel="…"
                          className="min-h-9 cursor-pointer rounded-md border border-line bg-card px-3 text-sm font-semibold text-ink-2"
                        />
                      </form>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </section>

        {/* Raise a ticket (stays visible while scrolling on big screens) */}
        <aside className="lg:sticky lg:top-6">
          <NewTicketForm key={user.id} />
        </aside>
      </div>
    </>
  );
}

export default function TicketsPage() {
  return (
    <main className="flex w-full flex-col gap-4 px-7 py-6">
      <Suspense fallback={<p className="text-ink-2">Loading tickets...</p>}>
        <TicketsContent />
      </Suspense>
    </main>
  );
}