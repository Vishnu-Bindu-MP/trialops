import { Suspense } from "react";
import Link from "next/link";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import ScheduleVisitForm from "./ScheduleVisitForm";
import { updateVisitStatus } from "./actions";
import { PageHeader, Pill, Pager, type Tone } from "../ui";
export const metadata = { title: "Visits" };

const PAGE_SIZE = 50;

// Each tab is a fixed piece of SQL from THIS list (never text typed by a user),
// so it's safe to build into the query.
const VIEWS = [
  { id: "upcoming", label: "Upcoming", where: "v.status = 'scheduled' AND v.visit_date::date >= CURRENT_DATE" },
  { id: "unmarked", label: "Not marked yet", where: "v.status = 'scheduled' AND v.visit_date::date < CURRENT_DATE" },
  { id: "missed", label: "Missed", where: "v.status = 'missed'" },
  { id: "done", label: "Done", where: "v.status = 'done'" },
  { id: "all", label: "All", where: "TRUE" },
];

type VisitRow = {
  id: number; visit_date: Date; visit_type: string; status: string; is_past: boolean;
  subject_id: number; subject_code: string; hospital_name: string;
};

function visitPill(v: VisitRow): { tone: Tone; text: string } {
  if (v.status === "done") return { tone: "good", text: "✓ Done" };
  if (v.status === "missed") return { tone: "warn", text: "▲ Missed" };
  if (v.is_past) return { tone: "warn", text: "▲ Not marked" };
  return { tone: "neutral", text: "• Scheduled" };
}

const formatDate = (d: Date) =>
  new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

async function VisitsContent({ searchParams }: { searchParams: Promise<{ view?: string; page?: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="text-ink-2">
        Please <Link href="/login" className="text-link underline">log in</Link> to view visits.
      </p>
    );
  }

  const canEdit = user.role !== "viewer";
  const siteFilter = user.role === "coordinator" ? user.site_id : null;

  const { view: rawView, page: rawPage } = await searchParams;
  const view = VIEWS.find((v) => v.id === rawView) ?? VIEWS[0];

  // Counts for every tab, in one query
  const countResult = await pool.query(
    `SELECT ${VIEWS.map((v) => `COUNT(*) FILTER (WHERE ${v.where})::int AS "${v.id}"`).join(", ")}
     FROM visits v JOIN subjects sub ON sub.id = v.subject_id
     WHERE ($1::int IS NULL OR sub.site_id = $1)`,
    [siteFilter]
  );
  const counts: Record<string, number> = countResult.rows[0];
  const total = counts[view.id];
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(totalPages, Math.max(1, Number(rawPage) || 1));

  const [rowsResult, patientsResult] = await Promise.all([
    pool.query(
      `SELECT v.id, v.visit_date, v.visit_type, v.status,
              (v.visit_date::date < CURRENT_DATE) AS is_past,
              sub.id AS subject_id, sub.subject_code, s.hospital_name
       FROM visits v
       JOIN subjects sub ON sub.id = v.subject_id
       JOIN sites s ON s.id = sub.site_id
       WHERE ($1::int IS NULL OR sub.site_id = $1) AND (${view.where})
       ORDER BY v.visit_date ${view.id === "upcoming" ? "ASC" : "DESC"}, v.id
       LIMIT $2 OFFSET $3`,
      [siteFilter, PAGE_SIZE, (page - 1) * PAGE_SIZE]
    ),
    canEdit
      ? pool.query(
          `SELECT sub.id, sub.subject_code, s.hospital_name
           FROM subjects sub JOIN sites s ON s.id = sub.site_id
           WHERE ($1::int IS NULL OR sub.site_id = $1) AND sub.status <> 'withdrawn'
           ORDER BY sub.subject_code`,
          [siteFilter]
        )
      : Promise.resolve(null),
  ]);
  const visits = rowsResult.rows as VisitRow[];

  const hrefFor = (p: number) => `/visits?view=${view.id}${p > 1 ? `&page=${p}` : ""}`;

  return (
    <>
      <PageHeader
        title="Visits"
        accent="Check-ups"
        subtitle={`${counts.upcoming} upcoming · ${counts.unmarked} not marked yet · ${counts.missed} missed${
          user.role === "coordinator" ? " · your hospital only" : ""
        }`}
      />

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-3 lg:col-span-2">
          <nav aria-label="Filter visits" className="flex flex-wrap gap-1.5">
            {VIEWS.map((v) => {
              const active = v.id === view.id;
              return (
                <Link
                  key={v.id}
                  href={`/visits?view=${v.id}`}
                  className={`flex min-h-9 items-center gap-1.5 rounded-md border px-3 text-sm ${
                    active ? "border-ink bg-ink font-semibold text-white" : "border-line bg-card text-ink-2 hover:text-ink"
                  }`}
                >
                  {v.label}
                  <span className={active ? "text-white/70" : "text-ink-3"}>{counts[v.id]}</span>
                </Link>
              );
            })}
          </nav>

          <section className="overflow-x-auto rounded-md border border-line bg-card">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold uppercase tracking-wide text-ink-3">
                  {["Date", "Patient", "Hospital", "Visit", "Status"].map((h) => (
                    <th key={h} className="sticky top-0 bg-page px-4 py-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visits.length === 0 ? (
                  <tr className="border-t border-line">
                    <td colSpan={5} className="px-4 py-6 text-center text-ink-3">No visits in this list.</td>
                  </tr>
                ) : (
                  visits.map((v) => {
                    const pill = visitPill(v);
                    return (
                      <tr key={v.id} className="border-t border-line">
                        <td className="whitespace-nowrap px-4 py-2.5 tabular-nums">{formatDate(v.visit_date)}</td>
                        <td className="px-4 py-2.5">
                          <Link href={`/patients/${v.subject_id}`} className="font-bold text-link hover:underline">
                            {v.subject_code}
                          </Link>
                        </td>
                        <td className="px-4 py-2.5 text-ink-2">{v.hospital_name}</td>
                        <td className="px-4 py-2.5">{v.visit_type}</td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Pill tone={pill.tone}>{pill.text}</Pill>
                            {canEdit && (
                              <form key={v.status} action={updateVisitStatus} className="flex items-center gap-1.5">
                                <input type="hidden" name="visitId" value={v.id} />
                                <select
                                  name="status"
                                  defaultValue={v.status}
                                  aria-label={`Status of ${v.subject_code} ${v.visit_type}`}
                                  className="min-h-8 rounded-md border border-line bg-card px-2 text-sm text-ink"
                                >
                                  <option value="scheduled">scheduled</option>
                                  <option value="done">done</option>
                                  <option value="missed">missed</option>
                                </select>
                                <button className="cursor-pointer rounded-md px-2 py-1 text-sm font-semibold text-link hover:bg-page">
                                  Save
                                </button>
                              </form>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </section>

          <Pager page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} hrefFor={hrefFor} />
        </div>

        <aside className="lg:sticky lg:top-6">
          {canEdit && patientsResult ? (
            <ScheduleVisitForm key={user.id} patients={patientsResult.rows} />
          ) : (
            <p className="flex flex-wrap items-center gap-2 rounded-md border border-line bg-card px-4 py-3 text-sm text-ink-2">
              <Pill tone="neutral">View only</Pill> You can see visits but can&apos;t change them.
            </p>
          )}
        </aside>
      </div>
    </>
  );
}

export default function VisitsPage({ searchParams }: { searchParams: Promise<{ view?: string; page?: string }> }) {
  return (
    <main className="flex w-full flex-col gap-4 px-7 py-6">
      <Suspense fallback={<p className="text-ink-2">Loading visits...</p>}>
        <VisitsContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}