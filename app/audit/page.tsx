import { Suspense } from "react";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

async function AuditTable() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return (
      <p className="bg-red-50 border border-red-200 text-red-700 rounded p-3">
        🔒 Only admins can view the audit log.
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

  if (logs.rows.length === 0) {
    return <p className="text-slate-600">No changes recorded yet.</p>;
  }

  return (
    <table className="w-full max-w-5xl border-collapse bg-white shadow rounded text-slate-800 text-sm">
      <thead>
        <tr className="bg-blue-700 text-white text-left">
          <th className="p-3">When</th>
          <th className="p-3">Who</th>
          <th className="p-3">Action</th>
          <th className="p-3">Table</th>
          <th className="p-3">Old value</th>
          <th className="p-3">New value</th>
        </tr>
      </thead>
      <tbody>
        {logs.rows.map((r) => (
          <tr key={r.id} className="border-b">
            <td className="p-3">
              {new Date(r.changed_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
            </td>
            <td className="p-3">{r.user_name ?? "System"}</td>
            <td className="p-3 font-medium">{r.action}</td>
            <td className="p-3">{r.table_name} #{r.record_id}</td>
            <td className="p-3 text-slate-500">{r.old_value ?? "—"}</td>
            <td className="p-3">{r.new_value ?? "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function AuditPage() {
  return (
    <main className="min-h-screen bg-slate-50 p-8 flex flex-col items-center gap-6">
      <h1 className="text-3xl font-bold text-blue-700">Audit Log</h1>
      <p className="text-slate-600">Every change: who, what and when.</p>
      <Suspense fallback={<p className="text-slate-600">Loading...</p>}>
        <AuditTable />
      </Suspense>
    </main>
  );
}