import { Suspense } from "react";
import Link from "next/link";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { PageHeader, Pill, TONE, siteStatus, type Tone } from "../ui";
export const metadata = { title: "Sites" };

// What one row on this page contains (so TypeScript knows every field's type)
type SiteRow = {
  id: number;
  hospital_name: string;
  city: string;
  trial_name: string;
  coordinators: string | null;
  enrolled: number;
  target: number;
  pct: number;
  status: { tone: Tone; icon: string; label: string };
};

async function SitesContent() {
  const user = await getCurrentUser();

  // SECURITY FIX (D-10): no data without logging in
  if (!user) {
    return (
      <p className="text-ink-2">
        Please <Link href="/login" className="text-link underline">log in</Link> to view sites.
      </p>
    );
  }

  // Least privilege (D-13): coordinators see only their own hospital, like every other page
  const isCoordinator = user.role === "coordinator";
  const siteFilter = isCoordinator ? user.site_id : null;

  // Hospitals + enrollment + the hospital's ACTIVE coordinators (first names)
  const result = await pool.query(
    `SELECT
       s.id,
       s.hospital_name,
       s.city,
       t.name AS trial_name,
       s.enrollment_target,
       COUNT(sub.id) FILTER (WHERE sub.status = 'enrolled') AS enrolled,
       (SELECT string_agg(split_part(u.name, ' (', 1), ', ' ORDER BY u.name)
          FROM users u
          WHERE u.site_id = s.id AND u.role = 'coordinator' AND u.active) AS coordinators
     FROM sites s
     JOIN trials t ON t.id = s.trial_id
     LEFT JOIN subjects sub ON sub.site_id = s.id
     WHERE ($1::int IS NULL OR s.id = $1)
     GROUP BY s.id, t.name
     ORDER BY t.name, s.hospital_name`,
    [siteFilter]
  );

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
      coordinators: row.coordinators ? String(row.coordinators) : null,
      enrolled,
      target,
      pct,
      status: siteStatus(pct),
    };
  });

  const totalEnrolled = sites.reduce((sum, s) => sum + s.enrolled, 0);
  const totalTarget = sites.reduce((sum, s) => sum + s.target, 0);
  const trialCount = new Set(sites.map((s) => s.trial_name)).size;
  const unstaffed = sites.filter((s) => !s.coordinators).length;

  const subtitle = isCoordinator
    ? `Your hospital · ${totalEnrolled} of ${totalTarget} patients enrolled`
    : `${sites.length} hospitals · ${trialCount} trials · ${totalEnrolled} of ${totalTarget} patients enrolled${
        unstaffed ? ` · ${unstaffed} without a coordinator` : ""
      }`;

  return (
    <>
      <PageHeader title="Sites" accent="Hospitals" subtitle={subtitle} />

      <section className="overflow-x-auto rounded-md border border-line bg-card">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-page text-left text-xs font-semibold uppercase tracking-wide text-ink-3">
              <th className="px-5 py-3">Hospital</th>
              <th className="px-5 py-3">Trial</th>
              <th className="px-5 py-3">Coordinator</th>
              <th className="px-5 py-3">Enrollment</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {sites.map((s) => (
              <tr key={s.id} className="border-t border-line">
                <td className="px-5 py-3">
                  <div className="font-semibold">{s.hospital_name}</div>
                  <span className="text-ink-3">{s.city}</span>
                </td>
                <td className="px-5 py-3 text-ink-2">{s.trial_name}</td>
                <td className="px-5 py-3">
                  {s.coordinators ? (
                    <span className="text-ink">{s.coordinators}</span>
                  ) : (
                    <Pill tone="warn">▲ No coordinator</Pill>
                  )}
                </td>
                <td className="w-[32%] px-5 py-3">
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
            ))}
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