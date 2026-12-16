import { Suspense } from "react";
import Link from "next/link";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import ReportSideEffectForm from "./ReportSideEffectForm";
import { PageHeader, Pill, type Tone } from "../ui";

const SEVERITY: Record<string, { tone: Tone; icon: string }> = {
  serious: { tone: "critical", icon: "!" },
  moderate: { tone: "warn", icon: "▲" },
  mild: { tone: "neutral", icon: "•" },
};

const FILTERS = [
  { id: "all", label: "All" },
  { id: "serious", label: "Serious" },
  { id: "moderate", label: "Moderate" },
  { id: "mild", label: "Mild" },
];

async function SideEffectsContent({ searchParams }: { searchParams: Promise<{ severity?: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="text-ink-2">
        Please <Link href="/login" className="text-link underline">log in</Link> to view side effects.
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

  // Same rule as every page: coordinators see only their hospital
  const siteFilter = isCoordinator ? user.site_id : null;

  const [events, patients] = await Promise.all([
    pool.query(
      `SELECT ae.id, ae.description, ae.severity, ae.reported_on,
              sub.id AS subject_id, sub.subject_code, s.hospital_name
       FROM adverse_events ae
       JOIN subjects sub ON sub.id = ae.subject_id
       JOIN sites s ON s.id = sub.site_id
       WHERE ($1::int IS NULL OR sub.site_id = $1)
       ORDER BY ae.reported_on DESC, ae.id DESC`,
      [siteFilter]
    ),
    canEdit
      ? pool.query(
          `SELECT sub.id, sub.subject_code, s.hospital_name
           FROM subjects sub
           JOIN sites s ON s.id = sub.site_id
           WHERE ($1::int IS NULL OR sub.site_id = $1)
           ORDER BY sub.subject_code`,
          [siteFilter]
        )
      : Promise.resolve(null),
  ]);

  const all = events.rows;
  const { severity: raw } = await searchParams;
  const filter = FILTERS.some((f) => f.id === raw) ? raw! : "all";
  const shown = filter === "all" ? all : all.filter((e) => e.severity === filter);
  const seriousCount = all.filter((e) => e.severity === "serious").length;

  return (
    <>
      <PageHeader
        title="Side effects"
        accent="Safety"
        subtitle={`${all.length} reported · ${seriousCount} serious · ${
          isCoordinator ? `${all[0]?.hospital_name ?? "your hospital"} only` : "all hospitals"
        }`}
      >
        {/* A normal link (not <Link>) because it downloads a file */}
        <a
          href={`/side-effects/export${filter !== "all" ? `?severity=${filter}` : ""}`}
          className="flex min-h-9 items-center gap-1.5 rounded-md border border-line bg-card px-3 text-sm font-semibold text-ink hover:border-ink-3"
        >
          Export CSV ↓
        </a>
      </PageHeader>

      <div className="grid items-start gap-4 lg:grid-cols-3">
        {/* Left: tabs + table */}
        <div className="flex flex-col gap-3 lg:col-span-2">
          <nav aria-label="Filter by severity" className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => {
              const count = f.id === "all" ? all.length : all.filter((e) => e.severity === f.id).length;
              const active = f.id === filter;
              return (
                <Link
                  key={f.id}
                  href={f.id === "all" ? "/side-effects" : `/side-effects?severity=${f.id}`}
                  className={`flex min-h-9 items-center gap-1.5 rounded-md border px-3 text-sm ${
                    active ? "border-ink bg-ink font-semibold text-white" : "border-line bg-card text-ink-2 hover:text-ink"
                  }`}
                >
                  {f.label}
                  <span className={active ? "text-white/70" : "text-ink-3"}>{count}</span>
                </Link>
              );
            })}
          </nav>

          <section className="overflow-x-auto rounded-md border border-line bg-card">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold uppercase tracking-wide text-ink-3">
                  {["Reported", "Patient", "Hospital", "What happened", "Severity"].map((h) => (
                    <th key={h} className="sticky top-0 bg-page px-4 py-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.length === 0 ? (
                  <tr className="border-t border-line">
                    <td colSpan={5} className="px-4 py-6 text-center text-ink-3">No side effects match this filter.</td>
                  </tr>
                ) : (
                  shown.map((e) => {
                    const sev = SEVERITY[e.severity] ?? SEVERITY.mild;
                    const serious = e.severity === "serious";
                    return (
                      <tr key={e.id} className="border-t border-line">
                        <td
                          className={`whitespace-nowrap px-4 py-2.5 tabular-nums text-ink-2 ${
                            serious ? "shadow-[inset_4px_0_0_var(--color-critical-bar)]" : ""
                          }`}
                        >
                          {new Date(e.reported_on).toLocaleDateString("en-IN", {
                            day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata",
                          })}
                        </td>
                        <td className="px-4 py-2.5">
                          <Link href={`/patients/${e.subject_id}`} className="font-bold tabular-nums text-link hover:underline">
                            {e.subject_code}
                          </Link>
                        </td>
                        <td className="px-4 py-2.5">{e.hospital_name}</td>
                        <td className="px-4 py-2.5">{e.description}</td>
                        <td className="px-4 py-2.5"><Pill tone={sev.tone}>{sev.icon} {e.severity}</Pill></td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </section>
        </div>

        {/* Right: form (or view-only note) + severity guide */}
        <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
          {canEdit && patients ? (
            <ReportSideEffectForm key={user.id} patients={patients.rows} />
          ) : (
            <p className="flex flex-wrap items-center gap-2 rounded-md border border-line bg-card px-4 py-3 text-sm text-ink-2">
              <Pill tone="neutral">View only</Pill> You can see and export side effects but can&apos;t report them.
            </p>
          )}

          <div className="flex flex-col gap-2 rounded-md border border-line bg-card px-5 py-4 text-sm">
            <h2 className="font-semibold">Severity guide</h2>
            <p className="flex items-start gap-2"><Pill tone="neutral">• mild</Pill><span className="text-ink-2">Small discomfort, no treatment needed</span></p>
            <p className="flex items-start gap-2"><Pill tone="warn">▲ moderate</Pill><span className="text-ink-2">Affects daily life, may need treatment</span></p>
            <p className="flex items-start gap-2"><Pill tone="critical">! serious</Pill><span className="text-ink-2">Dangerous or needs a hospital stay. Must be reported to the sponsor quickly.</span></p>
          </div>
        </aside>
      </div>
    </>
  );
}

export default function SideEffectsPage({ searchParams }: { searchParams: Promise<{ severity?: string }> }) {
  return (
    <main className="flex w-full flex-col gap-4 px-7 py-6">
      <Suspense fallback={<p className="text-ink-2">Loading side effects...</p>}>
        <SideEffectsContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}