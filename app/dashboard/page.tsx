import { Suspense } from "react";
import Link from "next/link";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
export const metadata = { title: "Dashboard" };

// ---------- Colour = meaning (names come from globals.css) ----------
type Tone = "critical" | "warn" | "good" | "neutral" | "info";

const TONE = {
  critical: { edge: "border-l-critical-bar", text: "text-critical", soft: "bg-critical-soft", bar: "bg-critical-bar" },
  warn: { edge: "border-l-warn-bar", text: "text-warn", soft: "bg-warn-soft", bar: "bg-warn-bar" },
  good: { edge: "border-l-good-bar", text: "text-good", soft: "bg-good-soft", bar: "bg-good-bar" },
  neutral: { edge: "border-l-neutral-bar", text: "text-neutral", soft: "bg-neutral-soft", bar: "bg-neutral-bar" },
  info: { edge: "border-l-info-bar", text: "text-ink", soft: "bg-neutral-soft", bar: "bg-info-bar" },
};

const SEVERITY: Record<string, { tone: Tone; icon: string }> = {
  serious: { tone: "critical", icon: "!" },
  moderate: { tone: "warn", icon: "▲" },
  mild: { tone: "neutral", icon: "•" },
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

// ---------- Small building blocks ----------
function Pill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  const t = TONE[tone];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-2 py-0.5 text-xs font-semibold ${t.text} ${t.soft}`}>
      {children}
    </span>
  );
}

function StatCard({ label, value, suffix, tone, colourValue }: {
  label: string; value: number; suffix?: string; tone: Tone; colourValue?: boolean;
}) {
  const t = TONE[tone];
  return (
    <div className={`flex flex-col gap-0.5 rounded-md border border-line border-l-4 ${t.edge} bg-card px-3.5 py-2.5`}>
      <span className="text-[13px] text-ink-2">{label}</span>
      <span className={`text-[26px] font-bold leading-tight tabular-nums ${colourValue ? t.text : "text-ink"}`}>
        {value}
        {suffix ? <span className="text-sm font-medium text-ink-3">{suffix}</span> : null}
      </span>
    </div>
  );
}

type Alert = { tone: Tone; tag: string; title: string; detail: string; cta: string; href: string };

function AttentionCard({ a }: { a: Alert }) {
  const t = TONE[a.tone];
  return (
    <Link
      href={a.href}
      className={`flex flex-col gap-1 rounded-md border border-line border-l-4 ${t.edge} bg-card px-3.5 py-3 transition-shadow hover:shadow-md`}
    >
      <span className={`self-start rounded px-2 py-0.5 text-[11px] font-bold tracking-wide ${t.text} ${t.soft}`}>{a.tag}</span>
      <span className="text-[15px] font-bold text-ink">{a.title}</span>
      <span className="text-[13px] text-ink-2">{a.detail}</span>
      <span className="mt-0.5 text-[13px] font-semibold text-link">{a.cta}</span>
    </Link>
  );
}

// ---------- The page content ----------
async function DashboardContent({ searchParams }: { searchParams: Promise<{ trial?: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="text-ink-2">
        Please <Link href="/login" className="text-link underline">log in</Link> to view the dashboard.
      </p>
    );
  }

  // Filter 1: coordinators see only their hospital
  const siteFilter = user.role === "coordinator" ? user.site_id : null;

  // Filter 2: trial tab from the URL (?trial=1), only if it's a real trial id
  const trialsResult = await pool.query(`SELECT id, name FROM trials ORDER BY id`);
  const trials = trialsResult.rows as { id: number; name: string }[];
  const { trial } = await searchParams;
  const picked = trials.find((t) => String(t.id) === trial);
  const trialFilter = user.role === "coordinator" ? null : picked ? picked.id : null;

  const params = [siteFilter, trialFilter];
  const ticketSql =
    user.role === "admin"
      ? pool.query(`SELECT priority, sla_due FROM tickets WHERE status <> 'resolved' ORDER BY sla_due ASC`)
      : pool.query(
          `SELECT priority, sla_due FROM tickets WHERE status <> 'resolved' AND raised_by = $1 ORDER BY sla_due ASC`,
          [user.id]
        );

  // Run all queries at the same time
  const [patientCounts, seriousEvents, missedVisits, openTickets, enrollment, recentEvents, aiToday] =
    await Promise.all([
      pool.query(
        `SELECT
           COUNT(*) AS total,
           COUNT(*) FILTER (WHERE sub.status = 'enrolled') AS enrolled,
           COUNT(*) FILTER (WHERE sub.status = 'screening') AS screening,
           COUNT(*) FILTER (WHERE sub.status = 'withdrawn') AS withdrawn
         FROM subjects sub
         JOIN sites s ON s.id = sub.site_id
         WHERE ($1::int IS NULL OR sub.site_id = $1) AND ($2::int IS NULL OR s.trial_id = $2)`,
        params
      ),
      pool.query(
        `SELECT sub.subject_code
         FROM adverse_events ae
         JOIN subjects sub ON sub.id = ae.subject_id
         JOIN sites s ON s.id = sub.site_id
         WHERE ae.severity = 'serious'
           AND ($1::int IS NULL OR sub.site_id = $1) AND ($2::int IS NULL OR s.trial_id = $2)
         ORDER BY ae.reported_on DESC`,
        params
      ),
      pool.query(
        `SELECT COUNT(*) AS count
         FROM visits v
         JOIN subjects sub ON sub.id = v.subject_id
         JOIN sites s ON s.id = sub.site_id
         WHERE v.status = 'missed'
           AND ($1::int IS NULL OR sub.site_id = $1) AND ($2::int IS NULL OR s.trial_id = $2)`,
        params
      ),
      ticketSql,
      pool.query(
        `SELECT s.id, s.hospital_name, s.city, s.enrollment_target,
                COUNT(sub.id) FILTER (WHERE sub.status = 'enrolled') AS enrolled,
                (SELECT COUNT(*) FROM users u
                  WHERE u.site_id = s.id AND u.role = 'coordinator' AND u.active)::int AS coordinators
         FROM sites s
         LEFT JOIN subjects sub ON sub.site_id = s.id
         WHERE ($1::int IS NULL OR s.id = $1) AND ($2::int IS NULL OR s.trial_id = $2)
         GROUP BY s.id
         ORDER BY s.hospital_name`,
        params
      ),
      pool.query(
        `SELECT ae.id, ae.description, ae.severity, sub.subject_code, s.hospital_name
         FROM adverse_events ae
         JOIN subjects sub ON sub.id = ae.subject_id
         JOIN sites s ON s.id = sub.site_id
         WHERE ($1::int IS NULL OR sub.site_id = $1) AND ($2::int IS NULL OR s.trial_id = $2)
         ORDER BY ae.reported_on DESC, ae.id DESC
         LIMIT 5`,
        params
      ),
      user.role === "admin"
        ? pool.query(`SELECT COUNT(*) AS count FROM agent_logs WHERE created_at >= CURRENT_DATE`)
        : Promise.resolve(null),
    ]);

  // ---------- Turn rows into numbers ----------
  const counts = patientCounts.rows[0];
  const seriousCodes: string[] = seriousEvents.rows.map((r) => r.subject_code);
  const missed = Number(missedVisits.rows[0].count);
  const tickets = openTickets.rows as { priority: string; sla_due: Date }[];

  const sites = enrollment.rows.map((s) => {
    const enrolled = Number(s.enrolled);
    const pct = Math.min(100, Math.round((enrolled / s.enrollment_target) * 100));
    const status: { tone: Tone; icon: string; label: string } =
      pct >= 40 ? { tone: "good", icon: "✓", label: "On track" }
      : pct >= 25 ? { tone: "warn", icon: "▲", label: "Behind" }
      : { tone: "critical", icon: "!", label: "Far behind" };
    return {
      id: s.id, name: s.hospital_name, city: s.city, target: Number(s.enrollment_target),
      enrolled, pct, status, coordinators: Number(s.coordinators),
    };
  });
  const totalTarget = sites.reduce((sum, s) => sum + s.target, 0);
  const overallPct = totalTarget ? Math.round((Number(counts.enrolled) / totalTarget) * 100) : 0;
  const unstaffed = sites.filter((s) => s.coordinators === 0);

  // ---------- "Needs attention" rules (no AI, just if-statements) ----------
  const alerts: Alert[] = [];
  if (seriousCodes.length > 0) {
    alerts.push({
      tone: "critical", tag: "! ACT NOW",
      title: plural(seriousCodes.length, "serious side effect"),
      detail: `${seriousCodes.slice(0, 3).join(", ")} need${seriousCodes.length === 1 ? "s" : ""} a safety review`,
      cta: "Review side effects →", href: "/side-effects?severity=serious",
    });
  }
  const worst = [...sites].sort((a, b) => a.pct - b.pct)[0];
  if (worst && worst.pct < 25) {
    alerts.push({
      tone: "critical", tag: "! ACT NOW",
      title: `${worst.name} far behind`,
      detail: `${worst.enrolled} of ${worst.target} patients enrolled (${worst.pct}%)`,
      cta: "Open sites →", href: "/sites",
    });
  }
  // A hospital with nobody to look after its patients (admins and viewers only)
  if (user.role !== "coordinator" && unstaffed.length > 0) {
    alerts.push({
      tone: "warn", tag: "▲ STAFFING",
      title: `${plural(unstaffed.length, "hospital")} without a coordinator`,
      detail: unstaffed.map((s) => s.name).join(", "),
      cta: user.role === "admin" ? "Manage users →" : "Open sites →",
      href: user.role === "admin" ? "/users" : "/sites",
    });
  }
  if (tickets.length > 0) {
    const soonest = tickets[0];
    const hoursLeft = Math.round((new Date(soonest.sla_due).getTime() - Date.now()) / 3_600_000);
    const overdue = hoursLeft < 0;
    alerts.push({
      tone: overdue ? "critical" : "warn", tag: overdue ? "! OVERDUE" : "▲ WATCH",
      title: plural(tickets.length, "open ticket"),
      detail: overdue
        ? `${soonest.priority} · overdue by ${Math.abs(hoursLeft)}h`
        : `${soonest.priority} · next due in ${hoursLeft}h`,
      cta: "Open tickets →", href: "/tickets",
    });
  }
  if (missed > 0) {
    alerts.push({
      tone: "warn", tag: "▲ WATCH",
      title: plural(missed, "missed visit"),
      detail: "Check-ups to reschedule",
      cta: "Open patients →", href: "/patients?filter=missed",
    });
  }
  const shownAlerts = alerts.slice(0, 3);

  // ---------- Heading text ----------
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(new Date())
  );
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const firstName = user.name.split(" (")[0];
  const subtitle =
    user.role === "coordinator"
      ? sites[0]?.name ?? "Your hospital"
      : picked
        ? `${picked.name} · ${plural(sites.length, "hospital")}`
        : `${trials.map((t) => t.name).join(" and ")} · all hospitals`;

  const tabs = [
    { label: "All trials", href: "/dashboard", active: !picked },
    ...trials.map((t) => ({
      label: t.name.replace(/\s*(study|trial).*$/i, ""), // "Diabetes Study 2026" -> "Diabetes"
      href: `/dashboard?trial=${t.id}`,
      active: picked?.id === t.id,
    })),
  ];

  return (
    <>
      {/* Heading + trial tabs */}
      <header className="flex flex-wrap items-end gap-3">
        <div className="mr-auto flex flex-col gap-1">
          <h1 className="font-serif text-[32px] font-semibold leading-tight">
            Dashboard · <span className="italic text-brand">Clinical Trials</span>
          </h1>
          <span className="text-sm text-ink-2">{greeting}, {firstName} · {subtitle}</span>
        </div>
        {user.role !== "coordinator" && (
          <nav aria-label="Trial filter" className="flex rounded-lg border border-line bg-card p-[3px]">
            {tabs.map((t) => (
              <Link
                key={t.href}
                href={t.href}
                className={`flex min-h-9 items-center rounded-md px-3.5 text-sm ${
                  t.active ? "bg-ink font-semibold text-white" : "text-ink-2 hover:text-ink"
                }`}
              >
                {t.label}
              </Link>
            ))}
          </nav>
        )}
      </header>

      {/* Needs attention today */}
      <section aria-labelledby="att" className="flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline gap-3">
          <h2 id="att" className="text-[15px] font-bold">Needs attention today</h2>
          <span className="text-xs text-ink-3">Click a card to open the page where you fix it</span>
        </div>
        {shownAlerts.length === 0 ? (
          <div className="rounded-md border border-line border-l-4 border-l-good-bar bg-card px-3.5 py-3">
            <Pill tone="good">✓ ALL CLEAR</Pill>
            <p className="mt-1 text-[15px] font-bold">Nothing urgent today</p>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-3">
            {shownAlerts.map((a) => <AttentionCard key={a.title} a={a} />)}
          </div>
        )}
      </section>

      {/* Number cards: always 8, so the grid is full for every role */}
      <section aria-label="Key figures" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Total patients" value={Number(counts.total)} tone="neutral" />
        <StatCard label="Enrolled" value={Number(counts.enrolled)} suffix={` / ${totalTarget}`} tone="good" />
        <StatCard label="Screening" value={Number(counts.screening)} tone="info" />
        <StatCard label="Withdrawn" value={Number(counts.withdrawn)} tone="neutral" />
        <StatCard label="Serious side effects" value={seriousCodes.length} tone={seriousCodes.length ? "critical" : "good"} colourValue />
        <StatCard label="Missed visits" value={missed} tone={missed ? "warn" : "good"} colourValue />
        <StatCard label="Open tickets" value={tickets.length} tone={tickets.length ? "warn" : "good"} colourValue />
        {aiToday ? (
          <StatCard label="AI requests today" value={Number(aiToday.rows[0].count)} suffix=" / 45" tone="neutral" />
        ) : (
          <StatCard label="Overall progress" value={overallPct} suffix="% of target" tone={overallPct >= 40 ? "good" : "warn"} />
        )}
      </section>

      {/* Enrollment + side effects, side by side on big screens */}
      <div className="grid gap-4 lg:grid-cols-5">
        <section aria-labelledby="bysite" className="flex flex-col gap-3 rounded-md border border-line bg-card px-5 py-4 lg:col-span-3">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 id="bysite" className="font-serif text-xl font-semibold">Enrollment by hospital</h2>
            <span className="text-xs text-ink-3">40% of target = on track</span>
            <Link href="/sites" className="ml-auto text-[13px] font-semibold text-link hover:underline">View sites →</Link>
          </div>
          {sites.map((s) => (
            <div key={s.id} className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold">{s.name}</span>
                <span className="text-ink-3">· {s.city}</span>
                <span className="ml-auto tabular-nums">
                  {s.enrolled} / {s.target} <span className="text-ink-3">({s.pct}%)</span>
                </span>
                <Pill tone={s.status.tone}>{s.status.icon} {s.status.label}</Pill>
              </div>
              <div className="h-2 rounded bg-neutral-soft">
                <div className={`h-2 rounded ${TONE[s.status.tone].bar}`} style={{ width: `${s.pct}%` }} />
              </div>
            </div>
          ))}
        </section>

        <section aria-labelledby="ae" className="flex flex-col rounded-md border border-line bg-card px-5 py-4 lg:col-span-2">
          <div className="flex items-baseline gap-2.5 pb-1.5">
            <h2 id="ae" className="font-serif text-xl font-semibold">Latest side effects</h2>
            <Link href="/side-effects" className="ml-auto text-[13px] font-semibold text-link hover:underline">View all →</Link>
          </div>
          {recentEvents.rows.length === 0 ? (
            <p className="text-sm text-ink-3">No side effects reported.</p>
          ) : (
            recentEvents.rows.map((e) => {
              const sev = SEVERITY[e.severity] ?? SEVERITY.mild;
              return (
                <div key={e.id} className="flex min-h-10 items-center gap-2 border-t border-line text-sm">
                  <span className="font-bold tabular-nums">{e.subject_code}</span>
                  <span className="min-w-0 flex-1 truncate">
                    {e.description} <span className="text-ink-3">· {e.hospital_name}</span>
                  </span>
                  <Pill tone={sev.tone}>{sev.icon} {e.severity}</Pill>
                </div>
              );
            })
          )}
        </section>
      </div>
    </>
  );
}

export default function DashboardPage({ searchParams }: { searchParams: Promise<{ trial?: string }> }) {
  return (
    <main className="flex w-full flex-col gap-4 px-7 py-6">
      <Suspense fallback={<p className="text-ink-2">Loading dashboard...</p>}>
        <DashboardContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}