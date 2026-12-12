import { Suspense } from "react";
import Link from "next/link";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

const severityColors: Record<string, string> = {
  mild: "bg-yellow-100 text-yellow-800",
  moderate: "bg-orange-100 text-orange-800",
  serious: "bg-red-100 text-red-700",
};

function StatCard({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className={`rounded shadow p-4 bg-white border-l-4 ${tone}`}>
      <p className="text-sm text-slate-500">{label}</p>
      <p className="text-3xl font-bold text-slate-800">{value}</p>
    </div>
  );
}

async function DashboardContent() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="text-slate-700">
        Please <Link href="/login" className="text-blue-700 underline">log in</Link> to view the dashboard.
      </p>
    );
  }

  // Coordinators see only their hospital; everyone else sees all
  const siteFilter = user.role === "coordinator" ? user.site_id : null;

  // Run all queries at the same time
  const [patientCounts, seriousEvents, missedVisits, openTickets, enrollment, recentEvents] =
    await Promise.all([
      pool.query(
        `SELECT
           COUNT(*) AS total,
           COUNT(*) FILTER (WHERE status = 'enrolled') AS enrolled,
           COUNT(*) FILTER (WHERE status = 'screening') AS screening,
           COUNT(*) FILTER (WHERE status = 'withdrawn') AS withdrawn
         FROM subjects
         WHERE ($1::int IS NULL OR site_id = $1)`,
        [siteFilter]
      ),
      pool.query(
        `SELECT COUNT(*) AS count
         FROM adverse_events ae
         JOIN subjects sub ON sub.id = ae.subject_id
         WHERE ae.severity = 'serious' AND ($1::int IS NULL OR sub.site_id = $1)`,
        [siteFilter]
      ),
      pool.query(
        `SELECT COUNT(*) AS count
         FROM visits v
         JOIN subjects sub ON sub.id = v.subject_id
         WHERE v.status = 'missed' AND ($1::int IS NULL OR sub.site_id = $1)`,
        [siteFilter]
      ),
      pool.query(`SELECT COUNT(*) AS count FROM tickets WHERE status <> 'resolved'`),
      pool.query(
        `SELECT s.id, s.hospital_name, s.enrollment_target,
                COUNT(sub.id) FILTER (WHERE sub.status = 'enrolled') AS enrolled
         FROM sites s
         LEFT JOIN subjects sub ON sub.site_id = s.id
         WHERE ($1::int IS NULL OR s.id = $1)
         GROUP BY s.id
         ORDER BY s.hospital_name`,
        [siteFilter]
      ),
      pool.query(
        `SELECT ae.id, ae.description, ae.severity, ae.reported_on,
                sub.subject_code, s.hospital_name
         FROM adverse_events ae
         JOIN subjects sub ON sub.id = ae.subject_id
         JOIN sites s ON s.id = sub.site_id
         WHERE ($1::int IS NULL OR sub.site_id = $1)
         ORDER BY ae.reported_on DESC
         LIMIT 5`,
        [siteFilter]
      ),
    ]);

  const counts = patientCounts.rows[0];

  return (
    <div className="w-full max-w-5xl flex flex-col gap-8">
      {/* Number cards */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total patients" value={Number(counts.total)} tone="border-blue-600" />
        <StatCard label="Enrolled" value={Number(counts.enrolled)} tone="border-green-600" />
        <StatCard label="Screening" value={Number(counts.screening)} tone="border-yellow-500" />
        <StatCard label="Withdrawn" value={Number(counts.withdrawn)} tone="border-slate-400" />
        <StatCard label="Serious side effects" value={Number(seriousEvents.rows[0].count)} tone="border-red-600" />
        <StatCard label="Missed visits" value={Number(missedVisits.rows[0].count)} tone="border-orange-500" />
        <StatCard label="Open tickets" value={Number(openTickets.rows[0].count)} tone="border-purple-600" />
      </section>

      {/* Enrollment bars */}
      <section className="bg-white rounded shadow p-6 text-slate-800">
        <h2 className="text-xl font-semibold mb-4">Enrollment by hospital</h2>
        <div className="flex flex-col gap-4">
          {enrollment.rows.map((site) => {
            const enrolled = Number(site.enrolled);
            const percent = Math.min(100, Math.round((enrolled / site.enrollment_target) * 100));
            const barColor = percent < 40 ? "bg-red-500" : "bg-green-500";
            return (
              <div key={site.id}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium">{site.hospital_name}</span>
                  <span>{enrolled} / {site.enrollment_target} ({percent}%)</span>
                </div>
                <div className="w-full bg-slate-200 rounded h-3">
                  <div className={`${barColor} h-3 rounded`} style={{ width: `${percent}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Latest side effects */}
      <section className="bg-white rounded shadow p-6 text-slate-800">
        <h2 className="text-xl font-semibold mb-4">Latest side effects</h2>
        {recentEvents.rows.length === 0 ? (
          <p className="text-slate-500">No side effects reported.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {recentEvents.rows.map((e) => (
              <li key={e.id} className="flex items-center justify-between border-b pb-2">
                <span>
                  <strong>{e.subject_code}</strong> · {e.hospital_name} · {e.description}
                </span>
                <span className={`px-2 py-1 rounded text-sm ${severityColors[e.severity]}`}>
                  {e.severity}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <main className="min-h-screen bg-slate-50 p-8 flex flex-col items-center gap-6">
      <h1 className="text-3xl font-bold text-blue-700">Dashboard</h1>
      <Suspense fallback={<p className="text-slate-600">Loading dashboard...</p>}>
        <DashboardContent />
      </Suspense>
    </main>
  );
}