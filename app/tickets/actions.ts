"use server";

import { revalidatePath } from "next/cache";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export type TicketFormState = { error?: string; success?: string };

const SLA_HOURS: Record<string, number> = { P1: 4, P2: 8, P3: 24, P4: 72 };
const TICKET_STATUSES = ["open", "in_progress", "resolved"];

export async function createTicket(
  prev: TicketFormState,
  formData: FormData
): Promise<TicketFormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please log in first." };

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const priority = String(formData.get("priority") ?? "");

  if (title.length < 5) return { error: "Title must be at least 5 characters." };
  if (description.length < 10) {
    return { error: "Please describe the problem (at least 10 characters)." };
  }
  if (!(priority in SLA_HOURS)) return { error: "Please choose a priority." };

  // Deadline = now + the hours for this priority
  const slaDue = new Date(Date.now() + SLA_HOURS[priority] * 60 * 60 * 1000);

  const inserted = await pool.query(
    `INSERT INTO tickets (raised_by, title, description, priority, sla_due)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [user.id, title, description, priority, slaDue]
  );
  const ticketId = inserted.rows[0].id;

  await logAudit({
    userId: user.id,
    tableName: "tickets",
    recordId: ticketId,
    action: "create",
    newValue: `${priority}: ${title}`,
  });

  revalidatePath("/tickets");
  revalidatePath("/dashboard");
  return {
    success: `Ticket #${ticketId} created. Fix due within ${SLA_HOURS[priority]} hours.`,
  };
}

export async function updateTicket(formData: FormData) {
  // Only the support team (admin) can work on tickets
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return;

  const ticketId = Number(formData.get("ticketId"));
  const newStatus = String(formData.get("status") ?? "");
  if (!TICKET_STATUSES.includes(newStatus)) return;

  const found = await pool.query(
    "SELECT id, status, assigned_to FROM tickets WHERE id = $1",
    [ticketId]
  );
  const ticket = found.rows[0];
  if (!ticket) return;

  // If nobody is assigned yet, assign it to the admin who acts on it
  const assignedTo = ticket.assigned_to ?? user.id;

  if (ticket.status === newStatus && ticket.assigned_to === assignedTo) return;

  // BUG FIX (found in UAT): reopening a resolved ticket must clear the old
  // AI suggestion, so an outdated fix can't be approved a second time.
  const reopening = ticket.status === "resolved" && newStatus !== "resolved";

  await pool.query(
    `UPDATE tickets
     SET status = $1,
         assigned_to = $2,
         ai_suggestion = CASE WHEN $4::boolean THEN NULL ELSE ai_suggestion END
     WHERE id = $3`,
    [newStatus, assignedTo, ticketId, reopening]
  );

  await logAudit({
    userId: user.id,
    tableName: "tickets",
    recordId: ticketId,
    action: "update",
    oldValue: `Ticket #${ticketId} status: ${ticket.status}`,
    newValue: `Ticket #${ticketId} status: ${newStatus}${reopening ? " (reopened, old AI suggestion cleared)" : ""}`,
  });

  revalidatePath("/tickets");
  revalidatePath("/dashboard");
}