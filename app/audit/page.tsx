import { Suspense } from "react";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { PageHeader, Pill } from "../ui";
export const metadata = { title: "Audit log" };

// Exports (and other "whole table" actions) are saved with record_id 0.
// Show "—" for those instead of a confusing "#0".
function recordLabel(table: string, id: number | null) {
  return id && Number(id) > 0 ? `${table} #${id}` : `${table} · —`;
}

async function AuditContent() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return (
      <p className="flex flex-wrap items-center gap-2 rounded-md border border-line border-l-4 border-l-neutral-bar bg-card px-4 py-3 text-sm text-ink-2">
        <Pill tone="neutral">Locked</Pill> Only admins can view the audit log.
      </p>
    );
  }

  const logs = await pool.query(`
    SELECT a.id, a.changed_at, u.name AS user_name, a.action,
           a.table_name, a.record_id, a.old_value, a.new_value
    FROM audit_log a
    LEFT JOIN users u ON u.id = a.user_id
    ORDER BY a.changed_at DESC
    LIMIT 100
  `);

  return (
    <>
      <p className="text-xs text-ink-3">
        Showing the latest {logs.rows.length} changes. Entries are read-only: they can&apos;t be edited or deleted.
      </p>

      {logs.rows.length === 0 ? (
        <p className="rounded-md border border-line bg-card px-5 py-6 text-center text-sm text-ink-3">
          No changes recorded yet.
        </p>
      ) : (
        <section className="overflow-x-auto rounded-md border border-line bg-card">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold uppercase tracking-wide text-ink-3">
                {["When", "Who", "Action", "Record", "Old value", "New value"].map((h) => (
                  <th key={h} className="sticky top-0 bg-page px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {logs.rows.map((r) => {
                const byAi = String(r.new_value ?? "").includes("AI fix");
                return (
                  <tr key={r.id} className="border-t border-line align-top">
                    <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-ink-2">
                      {new Date(r.changed_at).toLocaleString("en-IN", {
                        timeZone: "Asia/Kolkata",
                        day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
                      })}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-semibold">{r.user_name ?? "System"}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        <Pill tone="neutral">{r.action}</Pill>
                        {byAi && <Pill tone="info">AI</Pill>}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-ink-2">{recordLabel(r.table_name, r.record_id)}</td>
                    <td className="px-4 py-2.5 text-ink-3">{r.old_value ?? "—"}</td>
                    <td className="px-4 py-2.5">{r.new_value ?? "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}

export default function AuditPage() {
  return (
    <main className="flex w-full flex-col gap-4 px-7 py-6">
      <PageHeader title="Audit log" accent="Every change" subtitle="Who changed what, and when (India time)" />
      <Suspense fallback={<p className="text-ink-2">Loading...</p>}>
        <AuditContent />
      </Suspense>
    </main>
  );
}