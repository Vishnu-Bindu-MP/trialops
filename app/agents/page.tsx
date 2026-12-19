import { Suspense } from "react";
import Link from "next/link";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { PageHeader, Pill, TONE, type Tone } from "../ui";
export const metadata = { title: "AI Activity" };

const DAILY_LIMIT = 15;
const AGENTS = ["assistant", "analytics", "support"];

const agentInfo: Record<string, { label: string; model: string }> = {
  assistant: { label: "AI Assistant", model: "Flash-Lite" },
  analytics: { label: "Analytics Agent", model: "Flash" },
  support: { label: "Support Agent", model: "Flash" },
};

// Colour = how close to the daily limit
function usageTone(percent: number): Tone {
  if (percent >= 80) return "critical";
  if (percent >= 50) return "warn";
  return "good";
}

// The Support Agent saves its result as JSON: turn it into readable text
function readableResult(agent: string, result: string | null) {
  if (!result) return "—";
  if (agent === "support") {
    try {
      const p = JSON.parse(result);
      return `Diagnosis: ${p.diagnosis}\nProposed fix (${p.actionType}): ${p.fixSummary}`;
    } catch {
      return result;
    }
  }
  return result;
}

async function AgentsContent({ searchParams }: { searchParams: Promise<{ agent?: string }> }) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return (
      <p className="flex flex-wrap items-center gap-2 rounded-md border border-line border-l-4 border-l-neutral-bar bg-card px-4 py-3 text-sm text-ink-2">
        <Pill tone="neutral">Locked</Pill> Only admins can view AI activity.
      </p>
    );
  }

  // Which agent filter is selected? (only allow known values)
  const { agent } = await searchParams;
  const filter = agent && AGENTS.includes(agent) ? agent : null;

  // Same queries as before
  const [usageToday, totals, logs] = await Promise.all([
    pool.query(
      `SELECT agent, COUNT(*) AS count FROM agent_logs
       WHERE created_at > NOW() - INTERVAL '1 day'
       GROUP BY agent`
    ),
    pool.query(`SELECT agent, COUNT(*) AS count FROM agent_logs GROUP BY agent`),
    pool.query(
      `SELECT id, agent, user_message, tool_called, result, created_at
       FROM agent_logs
       WHERE ($1::text IS NULL OR agent = $1)
       ORDER BY created_at DESC
       LIMIT 50`,
      [filter]
    ),
  ]);

  const today: Record<string, number> = {};
  for (const r of usageToday.rows) today[r.agent] = Number(r.count);
  const allTime: Record<string, number> = {};
  for (const r of totals.rows) allTime[r.agent] = Number(r.count);

  const tabs = [{ id: null as string | null, label: "All" }, ...AGENTS.map((a) => ({ id: a, label: agentInfo[a].label }))];

  return (
    <>
      {/* Usage cards */}
      <section aria-label="Usage in the last 24 hours" className="grid gap-3 md:grid-cols-3">
        {AGENTS.map((a) => {
          const used = today[a] ?? 0;
          const percent = Math.min(100, Math.round((used / DAILY_LIMIT) * 100));
          const tone = usageTone(percent);
          return (
            <div key={a} className={`flex flex-col gap-1.5 rounded-md border border-line border-l-4 ${TONE[tone].edge} bg-card px-4 py-3`}>
              <div className="flex items-center gap-2">
                <span className="font-semibold">{agentInfo[a].label}</span>
                <span className="ml-auto text-xs text-ink-3">{agentInfo[a].model}</span>
              </div>
              <span className="text-[13px] text-ink-2">Used in the last 24 hours</span>
              <span className={`text-[26px] font-bold leading-tight tabular-nums ${percent >= 50 ? TONE[tone].text : "text-ink"}`}>
                {used}<span className="text-sm font-medium text-ink-3"> / {DAILY_LIMIT}</span>
              </span>
              <div className="h-2 rounded bg-neutral-soft">
                <div className={`h-2 rounded ${TONE[tone].bar}`} style={{ width: `${percent}%` }} />
              </div>
              <span className="text-xs text-ink-3">All time: {allTime[a] ?? 0} requests</span>
            </div>
          );
        })}
      </section>

      {/* Filter tabs */}
      <nav aria-label="Filter by agent" className="flex flex-wrap gap-1.5">
        {tabs.map((t) => {
          const active = t.id === filter;
          return (
            <Link
              key={t.label}
              href={t.id ? `/agents?agent=${t.id}` : "/agents"}
              className={`flex min-h-9 items-center rounded-md border px-3 text-sm ${
                active ? "border-ink bg-ink font-semibold text-white" : "border-line bg-card text-ink-2 hover:text-ink"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>

      {/* Activity list */}
      {logs.rows.length === 0 ? (
        <p className="rounded-md border border-line bg-card px-5 py-6 text-center text-sm text-ink-3">No AI activity yet.</p>
      ) : (
        <section className="flex flex-col gap-3">
          {logs.rows.map((log) => (
            <article key={log.id} className="flex flex-col gap-2 rounded-md border border-line bg-card px-5 py-4 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone="neutral">{agentInfo[log.agent]?.label ?? log.agent}</Pill>
                <span className="ml-auto tabular-nums text-ink-3">
                  {new Date(log.created_at).toLocaleString("en-IN", {
                    timeZone: "Asia/Kolkata",
                    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
                  })}
                </span>
              </div>

              <p><span className="text-ink-3">Asked:</span> {log.user_message}</p>
              <p className="whitespace-pre-wrap text-ink-2">
                <span className="text-ink-3">Result:</span> {readableResult(log.agent, log.result)}
              </p>

              {log.tool_called && (
                <details className="text-xs">
                  <summary className="cursor-pointer font-semibold text-link">SQL the agent ran</summary>
                  <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-md bg-ink p-3 font-mono text-[12px] leading-relaxed text-white/90">
                    {log.tool_called}
                  </pre>
                </details>
              )}
            </article>
          ))}
        </section>
      )}
    </>
  );
}

export default function AgentsPage({ searchParams }: { searchParams: Promise<{ agent?: string }> }) {
  return (
    <main className="flex w-full flex-col gap-4 px-7 py-6">
      <PageHeader
        title="AI Activity"
        accent="Observability"
        subtitle="Everything the AI agents did: questions, SQL, answers and daily usage"
      />
      <Suspense fallback={<p className="text-ink-2">Loading activity...</p>}>
        <AgentsContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}