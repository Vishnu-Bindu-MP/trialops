import { Suspense } from "react";
import Link from "next/link";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import NewTicketForm from "./NewTicketForm";
import SubmitButton from "./SubmitButton";
import { updateTicket } from "./actions";
import { diagnoseTicket, applyAiFix, dismissAiFix, type FixProposal } from "./aiActions";

const priorityColors: Record<string, string> = {
  P1: "bg-red-600 text-white",
  P2: "bg-orange-500 text-white",
  P3: "bg-yellow-400 text-slate-900",
  P4: "bg-slate-300 text-slate-800",
};

const statusLabels: Record<string, string> = {
  open: "Open",
  in_progress: "In progress",
  resolved: "Resolved",
};

function slaBadge(slaDue: Date | null, status: string) {
  if (status === "resolved") return { text: "✅ Done", cls: "bg-green-100 text-green-700" };
  if (!slaDue) return { text: "No deadline", cls: "bg-slate-100 text-slate-600" };

  const hoursLeft = (new Date(slaDue).getTime() - Date.now()) / (60 * 60 * 1000);

  if (hoursLeft < 0) {
    return { text: `🔴 Overdue by ${Math.ceil(-hoursLeft)}h`, cls: "bg-red-100 text-red-700" };
  }
  if (hoursLeft < 2) {
    return { text: `🟠 ${Math.ceil(hoursLeft * 60)} min left`, cls: "bg-orange-100 text-orange-800" };
  }
  return { text: `🟢 ${Math.round(hoursLeft)}h left`, cls: "bg-blue-100 text-blue-700" };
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
      <p className="text-slate-700">
        Please <Link href="/login" className="text-blue-700 underline">log in</Link> to view tickets.
      </p>
    );
  }

  const isAdmin = user.role === "admin";
  const raisedByFilter = isAdmin ? null : user.id;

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

  return (
    <>
      <NewTicketForm key={user.id} />

      <p className="text-slate-600">
        {isAdmin ? "All tickets" : "Your tickets"}: {tickets.rows.length}
      </p>

      <div className="w-full max-w-5xl flex flex-col gap-4">
        {tickets.rows.map((t) => {
          const sla = slaBadge(t.sla_due, t.status);
          const suggestion = parseSuggestion(t.ai_suggestion);
          const isOpen = t.status !== "resolved";

          return (
            <div key={t.id} className="bg-white shadow rounded p-4 text-slate-800 flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`px-2 py-1 rounded text-xs font-bold ${priorityColors[t.priority]}`}>
                  {t.priority}
                </span>
                <span className="font-semibold">#{t.id} · {t.title}</span>
                <span className={`ml-auto px-2 py-1 rounded text-sm ${sla.cls}`}>{sla.text}</span>
              </div>

              <p className="text-slate-600">{t.description}</p>

              <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500">
                <span>Raised by: <strong>{t.raised_by_name}</strong></span>
                <span>Assigned to: <strong>{t.assigned_to_name ?? "Nobody yet"}</strong></span>

                {isAdmin ? (
                  <form key={t.status} action={updateTicket} className="ml-auto flex items-center gap-2">
                    <input type="hidden" name="ticketId" value={t.id} />
                    <select name="status" defaultValue={t.status} className="border rounded px-2 py-1">
                      <option value="open">Open</option>
                      <option value="in_progress">In progress</option>
                      <option value="resolved">Resolved</option>
                    </select>
                    <button className="text-blue-700 underline">Update</button>
                  </form>
                ) : (
                  <span className="ml-auto">Status: <strong>{statusLabels[t.status]}</strong></span>
                )}
              </div>

              {/* ── AI Support Agent (admins only) ── */}
              {isAdmin && isOpen && !suggestion && (
                <form action={diagnoseTicket}>
                  <input type="hidden" name="ticketId" value={t.id} />
                  <SubmitButton
                    label="🤖 Diagnose with AI"
                    pendingLabel="🔎 Investigating... (10–20 sec)"
                    className="bg-purple-600 text-white px-3 py-1 rounded text-sm"
                  />
                </form>
              )}

              {isAdmin && isOpen && suggestion && (
                <div className="border border-purple-200 bg-purple-50 rounded p-3 flex flex-col gap-2">
                  <p className="font-semibold text-purple-800">🤖 AI diagnosis</p>
                  <p>{suggestion.diagnosis}</p>
                  <p>
                    <strong>Suggested fix:</strong>{" "}
                    {suggestion.actionType === "none"
                      ? `No automatic fix. ${suggestion.fixSummary}`
                      : suggestion.fixSummary}
                  </p>
                  <p className="text-xs text-purple-700">
                    ⏸ Nothing has been changed. An admin must approve this fix.
                  </p>
                  <div className="flex gap-2">
                    {suggestion.actionType !== "none" && (
                      <form action={applyAiFix}>
                        <input type="hidden" name="ticketId" value={t.id} />
                        <SubmitButton
                          label="✅ Approve & apply"
                          pendingLabel="Applying..."
                          className="bg-green-600 text-white px-3 py-1 rounded text-sm"
                        />
                      </form>
                    )}
                    <form action={dismissAiFix}>
                      <input type="hidden" name="ticketId" value={t.id} />
                      <SubmitButton
                        label="✖ Dismiss"
                        pendingLabel="..."
                        className="bg-slate-200 text-slate-700 px-3 py-1 rounded text-sm"
                      />
                    </form>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

export default function TicketsPage() {
  return (
    <main className="min-h-screen bg-slate-50 p-8 flex flex-col items-center gap-6">
      <h1 className="text-3xl font-bold text-blue-700">Support Tickets</h1>
      <Suspense fallback={<p className="text-slate-600">Loading tickets...</p>}>
        <TicketsContent />
      </Suspense>
    </main>
  );
}