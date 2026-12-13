import { Suspense } from "react";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { PageHeader, Pill, TONE, siteStatus, type Tone } from "../ui";

// What one row on this page contains (so TypeScript knows every field's type)
type SiteRow = {
  id: number;
  hospital_name: string;
  city: string;
  trial_name: string;
  enrolled: number;
  target: number;
  pct: number;
  status: { tone: Tone; icon: string; label: string };
};

async function SitesContent() {
  const user = await getCurrentUser();

  // Same query as before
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

  // Build each site field by field, with clear types
  const sites: SiteRow[] = result.rows.map((row) => {
    const enrolled = Number(row.enrolled);
    const target = Number(row.enrollment_target);
    const pct = Math.min(100, Math.round((enrolled / target) * 100));
    return {
      id: Number(row.id),
      hospital_name: String(row.hospital_name),
      city: String(row.city),
      trial_name: String(row.trial_name),
      enrolled,
      target,
      pct,
      status: siteStatus(pct),
    };
  });

  const totalEnrolled = sites.reduce((sum, s) => sum + s.enrolled, 0);
  const totalTarget = sites.reduce((sum, s) => sum + s.target, 0);
  const trialCount = new Set(sites.map((s) => s.trial_name)).size;

  return (
    <>
      <PageHeader
        title="Sites"
        accent="Hospitals"
        subtitle={`${sites.length} hospitals · ${trialCount} trials · ${totalEnrolled} of ${totalTarget} patients enrolled`}
      />

      <section className="overflow-x-auto rounded-md border border-line bg-card">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-page text-left text-xs font-semibold uppercase tracking-wide text-ink-3">
              <th className="px-5 py-3">Hospital</th>
              <th className="px-5 py-3">Trial</th>
              <th className="px-5 py-3">Enrollment</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {sites.map((s) => {
              const isMine = user?.role === "coordinator" && user.site_id === s.id;
              return (
                <tr key={s.id} className={`border-t border-line ${isMine ? "bg-brand-soft/40" : ""}`}>
                  <td className="px-5 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{s.hospital_name}</span>
                      {isMine && <Pill tone="neutral">Your hospital</Pill>}
                    </div>
                    <span className="text-ink-3">{s.city}</span>
                  </td>
                  <td className="px-5 py-3 text-ink-2">{s.trial_name}</td>
                  <td className="w-[38%] px-5 py-3">
                    <div className="mb-1.5 tabular-nums">
                      {s.enrolled} / {s.target} <span className="text-ink-3">({s.pct}%)</span>
                    </div>
                    <div className="h-2 rounded bg-neutral-soft">
                      <div className={`h-2 rounded ${TONE[s.status.tone].bar}`} style={{ width: `${s.pct}%` }} />
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    <Pill tone={s.status.tone}>{s.status.icon} {s.status.label}</Pill>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <p className="text-xs text-ink-3">
        Rule: ✓ On track = 40% or more of target · ▲ Behind = 25–39% · ! Far behind = under 25%
      </p>
    </>
  );
}

export default function SitesPage() {
  return (
    <main className="flex w-full flex-col gap-4 px-7 py-6">
      <Suspense fallback={<p className="text-ink-2">Loading sites...</p>}>
        <SitesContent />
      </Suspense>
    </main>
  );
}