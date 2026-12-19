import { Suspense } from "react";
import Link from "next/link";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { PageHeader, Pill, type Tone } from "../../ui";
export const metadata = { title: "Patient details" };

const STATUS: Record<string, { tone: Tone; icon: string }> = {
  enrolled: { tone: "good", icon: "✓" },
  screening: { tone: "neutral", icon: "…" },
  withdrawn: { tone: "neutral", icon: "–" },
};
const SEVERITY: Record<string, { tone: Tone; icon: string }> = {
  serious: { tone: "critical", icon: "!" },
  moderate: { tone: "warn", icon: "▲" },
  mild: { tone: "neutral", icon: "•" },
};

const formatDate = (d: Date) =>
  new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const formatTime = (d: Date) =>
  new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });

function NotFound() {
  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-md border border-line bg-card px-4 py-3 text-sm text-ink-2">
        Patient not found, or not at your hospital.
      </p>
      <Link href="/patients" className="text-sm font-semibold text-link hover:underline">← All patients</Link>
    </div>
  );
}

async function PatientContent({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="text-ink-2">
        Please <Link href="/login" className="text-link underline">log in</Link> to view this patient.
      </p>
    );
  }

  const { id } = await params;
  const patientId = Number(id);
  if (!Number.isInteger(patientId) || patientId <= 0) return <NotFound />;

  // Coordinators may only open their own hospital's patients.
  // Others get the SAME "not found" message, so nobody learns which patients exist elsewhere.
  const siteFilter = user.role === "coordinator" ? user.site_id : null;
  const found = await pool.query(
    `SELECT sub.id, sub.subject_code, sub.age, sub.gender, sub.status, sub.enrolled_at,
            s.hospital_name, s.city, t.name AS trial_name
     FROM subjects sub
     JOIN sites s ON s.id = sub.site_id
     JOIN trials t ON t.id = s.trial_id
     WHERE sub.id = $1 AND ($2::int IS NULL OR sub.site_id = $2)`,
    [patientId, siteFilter]
  );
  const patient = found.rows[0];
  if (!patient) return <NotFound />;

  const [visits, events, history] = await Promise.all([
    pool.query(
      `SELECT id, visit_date, visit_type, status, (visit_date::date < CURRENT_DATE) AS is_past
       FROM visits WHERE subject_id = $1 ORDER BY visit_date DESC`,
      [patientId]
    ),
    pool.query(
      `SELECT id, description, severity, reported_on
       FROM adverse_events WHERE subject_id = $1 ORDER BY reported_on DESC`,
      [patientId]
    ),
    // Every audit entry about this patient, their visits, or their side effects
    pool.query(
      `SELECT a.id, a.changed_at, a.action, a.table_name, a.old_value, a.new_value, u.name AS user_name
       FROM audit_log a
       LEFT JOIN users u ON u.id = a.user_id
       WHERE (a.table_name = 'subjects' AND a.record_id = $1)
          OR (a.table_name = 'visits' AND a.record_id IN (SELECT id FROM visits WHERE subject_id = $1))
          OR (a.table_name = 'adverse_events' AND a.record_id IN (SELECT id FROM adverse_events WHERE subject_id = $1))
       ORDER BY a.changed_at DESC
       LIMIT 50`,
      [patientId]
    ),
  ]);

  const st = STATUS[patient.status] ?? STATUS.screening;
  const missed = visits.rows.filter((v) => v.status === "missed").length;
  const done = visits.rows.filter((v) => v.status === "done").length;

  const facts = [
    { label: "Status", value: <Pill tone={st.tone}>{st.icon} {patient.status}</Pill> },
    { label: "Age", value: patient.age },
    { label: "Gender", value: patient.gender },
    { label: "In the trial since", value: formatDate(patient.enrolled_at) },
    { label: "Visits", value: `${done} done · ${missed} missed` },
    { label: "Side effects", value: events.rows.length },
  ];

  return (
    <>
      <Link href="/patients" className="text-sm font-semibold text-link hover:underline">← All patients</Link>
      <PageHeader
        title={patient.subject_code}
        accent="Patient"
        subtitle={`${patient.hospital_name}, ${patient.city} · ${patient.trial_name}`}
      />

      <section aria-label="Patient facts" className="grid grid-cols-2 gap-3 md:grid-cols-6">
        {facts.map((f) => (
          <div key={f.label} className="flex flex-col gap-1 rounded-md border border-line bg-card px-3.5 py-2.5">
            <span className="text-xs text-ink-3">{f.label}</span>
            <span className="text-sm font-semibold">{f.value}</span>
          </div>
        ))}
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section aria-labelledby="pv" className="flex flex-col rounded-md border border-line bg-card px-5 py-4">
          <div className="flex items-baseline gap-2 pb-1.5">
            <h2 id="pv" className="font-serif text-xl font-semibold">Visits</h2>
            <Link href="/visits" className="ml-auto text-[13px] font-semibold text-link hover:underline">Manage visits →</Link>
          </div>
          {visits.rows.length === 0 ? (
            <p className="text-sm text-ink-3">No visits yet.</p>
          ) : (
            visits.rows.map((v) => {
              const pill: { tone: Tone; text: string } =
                v.status === "done" ? { tone: "good", text: "✓ Done" }
                : v.status === "missed" ? { tone: "warn", text: "▲ Missed" }
                : v.is_past ? { tone: "warn", text: "▲ Not marked" }
                : { tone: "neutral", text: "• Scheduled" };
              return (
                <div key={v.id} className="flex min-h-10 items-center gap-3 border-t border-line text-sm">
                  <span className="w-28 tabular-nums text-ink-2">{formatDate(v.visit_date)}</span>
                  <span className="flex-1">{v.visit_type}</span>
                  <Pill tone={pill.tone}>{pill.text}</Pill>
                </div>
              );
            })
          )}
        </section>

        <section aria-labelledby="pse" className="flex flex-col rounded-md border border-line bg-card px-5 py-4">
          <div className="flex items-baseline gap-2 pb-1.5">
            <h2 id="pse" className="font-serif text-xl font-semibold">Side effects</h2>
            <Link href="/side-effects" className="ml-auto text-[13px] font-semibold text-link hover:underline">Report one →</Link>
          </div>
          {events.rows.length === 0 ? (
            <p className="text-sm text-ink-3">No side effects reported.</p>
          ) : (
            events.rows.map((e) => {
              const sev = SEVERITY[e.severity] ?? SEVERITY.mild;
              return (
                <div key={e.id} className="flex min-h-10 items-center gap-3 border-t border-line text-sm">
                  <span className="w-28 tabular-nums text-ink-2">{formatDate(e.reported_on)}</span>
                  <span className="flex-1">{e.description}</span>
                  <Pill tone={sev.tone}>{sev.icon} {e.severity}</Pill>
                </div>
              );
            })
          )}
        </section>
      </div>

      <section aria-labelledby="ph" className="flex flex-col rounded-md border border-line bg-card px-5 py-4">
        <h2 id="ph" className="pb-1.5 font-serif text-xl font-semibold">History</h2>
        {history.rows.length === 0 ? (
          <p className="text-sm text-ink-3">No recorded changes yet (seed data has no history).</p>
        ) : (
          history.rows.map((h) => (
            <div key={h.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-line py-2 text-sm">
              <span className="w-32 tabular-nums text-ink-3">{formatTime(h.changed_at)}</span>
              <span className="font-semibold">{h.user_name ?? "System"}</span>
              <Pill tone="neutral">{h.action}</Pill>
              <span className="text-ink-3">{h.old_value ? `${h.old_value} → ` : ""}</span>
              <span>{h.new_value ?? "—"}</span>
            </div>
          ))
        )}
      </section>
    </>
  );
}

export default function PatientPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="flex w-full flex-col gap-4 px-7 py-6">
      <Suspense fallback={<p className="text-ink-2">Loading patient...</p>}>
        <PatientContent params={params} />
      </Suspense>
    </main>
  );
}