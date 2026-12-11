import { Suspense } from "react";
import { pool } from "@/lib/db";

async function SitesTable() {
  const result = await pool.query(`
    SELECT
      s.id,
      s.hospital_name,
      s.city,
      t.name AS trial_name,
      s.enrollment_target,
      COUNT(sub.id) FILTER (WHERE sub.status = 'enrolled') AS enrolled
    FROM sites s
    JOIN trials t ON t.id = s.trial_id
    LEFT JOIN subjects sub ON sub.site_id = s.id
    GROUP BY s.id, t.name
    ORDER BY t.name, s.hospital_name
  `);

  return (
    <table className="w-full max-w-4xl border-collapse bg-white shadow rounded text-slate-800">
      <thead>
        <tr className="bg-blue-700 text-white text-left">
          <th className="p-3">Hospital</th>
          <th className="p-3">City</th>
          <th className="p-3">Trial</th>
          <th className="p-3">Enrolled / Target</th>
          <th className="p-3">Status</th>
        </tr>
      </thead>
      <tbody>
        {result.rows.map((site) => {
          const enrolled = Number(site.enrolled);
          const percent = Math.round((enrolled / site.enrollment_target) * 100);
          const behind = percent < 40;
          return (
            <tr key={site.id} className="border-b">
              <td className="p-3 font-medium">{site.hospital_name}</td>
              <td className="p-3">{site.city}</td>
              <td className="p-3">{site.trial_name}</td>
              <td className="p-3">
                {enrolled} / {site.enrollment_target} ({percent}%)
              </td>
              <td className="p-3">
                {behind ? (
                  <span className="bg-red-100 text-red-700 px-2 py-1 rounded text-sm">Behind</span>
                ) : (
                  <span className="bg-green-100 text-green-700 px-2 py-1 rounded text-sm">On track</span>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export default function SitesPage() {
  return (
    <main className="min-h-screen bg-slate-50 p-8 flex flex-col items-center gap-6">
      <h1 className="text-3xl font-bold text-blue-700">Trial Sites</h1>
      <Suspense fallback={<p className="text-slate-600">Loading sites...</p>}>
        <SitesTable />
      </Suspense>
    </main>
  );
}