import { Suspense } from "react";
import Link from "next/link";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import AddPatientForm from "./AddPatientForm";
import { updatePatientStatus } from "./actions";
import { PageHeader, Pill, Pager, type Tone } from "../ui";
export const metadata = { title: "Patients" };

const PAGE_SIZE = 50;

// Patient status: identity, not alarm (green only for "enrolled")
const STATUS: Record<string, { tone: Tone; icon: string }> = {
  enrolled: { tone: "good", icon: "✓" },
  screening: { tone: "neutral", icon: "…" },
  withdrawn: { tone: "neutral", icon: "–" },
};

// Worst side effect: 3 = serious, 2 = moderate, 1 = mild
const AE: Record<number, { tone: Tone; icon: string; label: string }> = {
  3: { tone: "critical", icon: "!", label: "serious" },
  2: { tone: "warn", icon: "▲", label: "moderate" },
  1: { tone: "neutral", icon: "•", label: "mild" },
};

const FILTERS = [
  { id: "all", label: "All" },
  { id: "screening", label: "Screening" },
  { id: "enrolled", label: "Enrolled" },
  { id: "withdrawn", label: "Withdrawn" },
  { id: "serious", label: "Serious side effects" },
  { id: "missed", label: "Missed visits" },
];

type Patient = {
  id: number; subject_code: string; age: number; gender: string; status: string;
  hospital_name: string; missed: number; worst_ae: number | null;
};

// One list of patients (with missed visits and worst side effect), used by both queries below
const PATIENTS_CTE = `
  WITH p AS (
    SELECT sub.id, sub.subject_code, sub.age, sub.gender, sub.status, s.hospital_name,
           (SELECT COUNT(*) FROM visits v
             WHERE v.subject_id = sub.id AND v.status = 'missed')::int AS missed,
           (SELECT MAX(CASE ae.severity WHEN 'serious' THEN 3 WHEN 'moderate' THEN 2 ELSE 1 END)
              FROM adverse_events ae WHERE ae.subject_id = sub.id) AS worst_ae
    FROM subjects sub
    JOIN sites s ON s.id = sub.site_id
    WHERE ($1::int IS NULL OR sub.site_id = $1)
  )`;

async function PatientsContent({ searchParams }: { searchParams: Promise<{ filter?: string; page?: string }> }) {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <p className="text-ink-2">
        Please <Link href="/login" className="text-link underline">log in</Link> to view patients.
      </p>
    );
  }

  const isCoordinator = user.role === "coordinator";
  const canEdit = user.role !== "viewer";

  if (isCoordinator && !user.site_id) {
    return (
      <p className="rounded-md border border-line border-l-4 border-l-critical-bar bg-card px-4 py-3 text-sm text-critical">
        ! Your account has no hospital assigned. Please contact an admin.
      </p>
    );
  }

  const siteFilter = isCoordinator ? user.site_id : null;

  const { filter: rawFilter, page: rawPage } = await searchParams;
  const filter = FILTERS.some((f) => f.id === rawFilter) ? rawFilter! : "all";

  // Counts for every tab, in one query
  const [sites, countResult] = await Promise.all([
    pool.query(
      `SELECT id, hospital_name FROM sites
       WHERE ($1::int IS NULL OR id = $1)
       ORDER BY hospital_name`,
      [siteFilter]
    ),
    pool.query(
      `${PATIENTS_CTE}
       SELECT COUNT(*)::int AS "all",
              COUNT(*) FILTER (WHERE status = 'screening')::int AS screening,
              COUNT(*) FILTER (WHERE status = 'enrolled')::int AS enrolled,
              COUNT(*) FILTER (WHERE status = 'withdrawn')::int AS withdrawn,
              COUNT(*) FILTER (WHERE worst_ae = 3)::int AS serious,
              COUNT(*) FILTER (WHERE missed > 0)::int AS missed
       FROM p`,
      [siteFilter]
    ),
  ]);
  const counts: Record<string, number> = countResult.rows[0];

  const total = counts[filter];
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(totalPages, Math.max(1, Number(rawPage) || 1));

  // Only ONE page of patients is loaded (LIMIT/OFFSET), not all of them
  const patients = await pool.query(
    `${PATIENTS_CTE}
     SELECT * FROM p
     WHERE ($2::text = 'all'
        OR ($2::text = 'serious' AND worst_ae = 3)
        OR ($2::text = 'missed' AND missed > 0)
        OR status = $2::text)
     ORDER BY subject_code DESC
     LIMIT $3 OFFSET $4`,
    [siteFilter, filter, PAGE_SIZE, (page - 1) * PAGE_SIZE]
  );
  const shown = patients.rows as Patient[];

  const hrefFor = (p: number) =>
    `/patients?${filter !== "all" ? `filter=${filter}&` : ""}${p > 1 ? `page=${p}` : ""}`.replace(/[?&]$/, "");

  return (
    <>
      <PageHeader
        title="Patients"
        accent="Subjects"
        subtitle={`${counts.all} patients · ${isCoordinator ? `${sites.rows[0]?.hospital_name} only` : "all hospitals"} · click a code to open the patient`}
      >
        {/* A normal link (not <Link>) because it downloads a file */}
        <a
          href={`/patients/export${filter !== "all" ? `?filter=${filter}` : ""}`}
          className="flex min-h-9 items-center gap-1.5 rounded-md border border-line bg-card px-3 text-sm font-semibold text-ink hover:border-ink-3"
        >
          Export CSV ↓
        </a>
      </PageHeader>

      {canEdit ? (
        <AddPatientForm sites={sites.rows} />
      ) : (
        <p className="flex items-center gap-2 rounded-md border border-line bg-card px-4 py-3 text-sm text-ink-2">
          <Pill tone="neutral">View only</Pill> You can see and export patients but can&apos;t add or change them.
        </p>
      )}

      {/* Filter tabs, each with its count */}
      <nav aria-label="Filter patients" className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => {
          const active = f.id === filter;
          return (
            <Link
              key={f.id}
              href={f.id === "all" ? "/patients" : `/patients?filter=${f.id}`}
              className={`flex min-h-9 items-center gap-1.5 rounded-md border px-3 text-sm ${
                active ? "border-ink bg-ink font-semibold text-white" : "border-line bg-card text-ink-2 hover:text-ink"
              }`}
            >
              {f.label}
              <span className={active ? "text-white/70" : "text-ink-3"}>{counts[f.id]}</span>
            </Link>
          );
        })}
      </nav>

      <section className="overflow-x-auto rounded-md border border-line bg-card">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold uppercase tracking-wide text-ink-3">
              {["Code", "Hospital", "Age", "Gender", "Side effects", "Missed visits", "Status"].map((h) => (
                <th key={h} className="sticky top-0 bg-page px-5 py-3">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 ? (
              <tr className="border-t border-line">
                <td colSpan={7} className="px-5 py-6 text-center text-ink-3">No patients match this filter.</td>
              </tr>
            ) : (
              shown.map((p) => {
                const st = STATUS[p.status] ?? STATUS.screening;
                const ae = p.worst_ae ? AE[p.worst_ae] : null;
                return (
                  <tr key={p.id} className="border-t border-line">
                    <td className="px-5 py-2.5">
                      <Link href={`/patients/${p.id}`} className="font-bold tabular-nums text-link hover:underline">
                        {p.subject_code}
                      </Link>
                    </td>
                    <td className="px-5 py-2.5">{p.hospital_name}</td>
                    <td className="px-5 py-2.5 tabular-nums">{p.age}</td>
                    <td className="px-5 py-2.5">{p.gender}</td>
                    <td className="px-5 py-2.5">
                      {ae ? <Pill tone={ae.tone}>{ae.icon} {ae.label}</Pill> : <span className="text-ink-3">—</span>}
                    </td>
                    <td className="px-5 py-2.5">
                      {p.missed > 0 ? <Pill tone="warn">▲ {p.missed}</Pill> : <span className="text-ink-3">—</span>}
                    </td>
                    <td className="px-5 py-2.5">
                      {canEdit ? (
                        <form key={p.status} action={updatePatientStatus} className="flex items-center gap-2">
                          <input type="hidden" name="patientId" value={p.id} />
                          <select
                            name="status"
                            defaultValue={p.status}
                            aria-label={`Status for ${p.subject_code}`}
                            className="min-h-8 rounded-md border border-line bg-card px-2 text-sm text-ink"
                          >
                            <option value="screening">screening</option>
                            <option value="enrolled">enrolled</option>
                            <option value="withdrawn">withdrawn</option>
                          </select>
                          <button className="cursor-pointer rounded-md px-2 py-1 text-sm font-semibold text-link hover:bg-page">
                            Save
                          </button>
                        </form>
                      ) : (
                        <Pill tone={st.tone}>{st.icon} {p.status}</Pill>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </section>

      <Pager page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} hrefFor={hrefFor} />
    </>
  );
}

export default function PatientsPage({ searchParams }: { searchParams: Promise<{ filter?: string; page?: string }> }) {
  return (
    <main className="flex w-full flex-col gap-4 px-7 py-6">
      <Suspense fallback={<p className="text-ink-2">Loading patients...</p>}>
        <PatientsContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}