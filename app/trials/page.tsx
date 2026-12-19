import { Suspense } from "react";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import TrialForm from "./TrialForm";
import SiteForm from "./SiteForm";
import { PageHeader, Pill, type Tone } from "../ui";
export const metadata = { title: "Trials & hospitals" };

const TRIAL_STATUS: Record<string, { tone: Tone; text: string }> = {
  active: { tone: "good", text: "✓ Active · recruiting" },
  on_hold: { tone: "warn", text: "▲ On hold" },
  completed: { tone: "neutral", text: "– Completed" },
};

type TrialRow = { id: number; name: string; drug_name: string; target_patients: number; status: string };
type SiteRow = {
  id: number; trial_id: number; hospital_name: string; city: string;
  enrollment_target: number; enrolled: number; coordinators: string | null;
};

async function TrialsContent() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return (
      <p className="flex flex-wrap items-center gap-2 rounded-md border border-line border-l-4 border-l-neutral-bar bg-card px-4 py-3 text-sm text-ink-2">
        <Pill tone="neutral">Locked</Pill> Only admins can manage trials and hospitals.
      </p>
    );
  }

  const [trialsResult, sitesResult] = await Promise.all([
    pool.query(`SELECT id, name, drug_name, target_patients, status FROM trials ORDER BY id`),
    pool.query(
      `SELECT s.id, s.trial_id, s.hospital_name, s.city, s.enrollment_target,
              COUNT(sub.id) FILTER (WHERE sub.status = 'enrolled')::int AS enrolled,
              (SELECT string_agg(split_part(u.name, ' (', 1), ', ' ORDER BY u.name)
                 FROM users u WHERE u.site_id = s.id AND u.role = 'coordinator' AND u.active) AS coordinators
       FROM sites s
       LEFT JOIN subjects sub ON sub.site_id = s.id
       GROUP BY s.id
       ORDER BY s.hospital_name`
    ),
  ]);
  const trials = trialsResult.rows as TrialRow[];
  const sites = sitesResult.rows as SiteRow[];

  return (
    <>
      <PageHeader
        title="Trials & hospitals"
        accent="Setup"
        subtitle={`${trials.length} trials · ${sites.length} hospitals · nothing is ever deleted; trials are closed instead`}
      />

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          {trials.map((t) => {
            const st = TRIAL_STATUS[t.status] ?? TRIAL_STATUS.active;
            const trialSites = sites.filter((s) => s.trial_id === t.id);
            const sumTargets = trialSites.reduce((sum, s) => sum + s.enrollment_target, 0);
            const enrolled = trialSites.reduce((sum, s) => sum + s.enrolled, 0);
            const matches = sumTargets === t.target_patients;

            return (
              <section key={t.id} className="flex flex-col gap-3 rounded-md border border-line bg-card px-5 py-4">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="mr-auto flex flex-col gap-1">
                    <h2 className="font-serif text-xl font-semibold">{t.name}</h2>
                    <span className="text-sm text-ink-2">
                      Drug: <strong>{t.drug_name}</strong> · {enrolled} of {t.target_patients} patients enrolled
                    </span>
                  </div>
                  <Pill tone={st.tone}>{st.text}</Pill>
                </div>

                <TrialForm trial={t} />

                <p className={`text-xs ${matches ? "text-ink-3" : "font-semibold text-warn"}`}>
                  {matches
                    ? `✓ Hospital targets add up to the trial target (${sumTargets}).`
                    : `▲ Hospital targets add up to ${sumTargets}, but the trial target is ${t.target_patients}.`}
                </p>

                {trialSites.length === 0 ? (
                  <p className="rounded-md border border-dashed border-line px-4 py-3 text-sm text-ink-3">
                    No hospitals yet. Add one with the form on the right.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-sm">
                      <thead>
                        <tr className="text-left text-xs font-semibold uppercase tracking-wide text-ink-3">
                          {["Hospital", "Coordinator", "Enrolled / target", ""].map((h) => (
                            <th key={h} className="bg-page px-3 py-2">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {trialSites.map((s) => (
                          <tr key={s.id} className="border-t border-line align-top">
                            <td className="px-3 py-2.5">
                              <div className="font-semibold">{s.hospital_name}</div>
                              <div className="text-ink-3">{s.city}</div>
                            </td>
                            <td className="px-3 py-2.5">
                              {s.coordinators ?? <Pill tone="warn">▲ No coordinator</Pill>}
                            </td>
                            <td className="px-3 py-2.5 tabular-nums">{s.enrolled} / {s.enrollment_target}</td>
                            <td className="px-3 py-2.5">
                              <SiteForm site={s} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            );
          })}
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
          <TrialForm key={`new-trial-${user.id}`} />
          <SiteForm key={`new-site-${user.id}`} trials={trials} />
        </aside>
      </div>
    </>
  );
}

export default function TrialsPage() {
  return (
    <main className="flex w-full flex-col gap-4 px-7 py-6">
      <Suspense fallback={<p className="text-ink-2">Loading trials...</p>}>
        <TrialsContent />
      </Suspense>
    </main>
  );
}