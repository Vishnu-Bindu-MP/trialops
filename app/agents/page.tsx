import { Suspense } from "react";
import Link from "next/link";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

const DAILY_LIMIT = 15;
const AGENTS = ["assistant", "analytics", "support"];

const agentInfo: Record<string, { label: string; color: string; model: string }> = {
  assistant: { label: "AI Assistant", color: "bg-blue-100 text-blue-700", model: "Flash-Lite" },
  analytics: { label: "Analytics Agent", color: "bg-green-100 text-green-700", model: "Flash" },
  support: { label: "Support Agent", color: "bg-purple-100 text-purple-700", model: "Flash" },
};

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

async function AgentsContent({
  searchParams,
}: {
  searchParams: Promise<{ agent?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return (
      <p className="bg-red-50 border border-red-200 text-red-700 rounded p-3">
        🔒 Only admins can view AI activity.
      </p>
    );
  }

  // Which agent filter is selected? (only allow known values)
  const { agent } = await searchParams;
  const filter = agent && AGENTS.includes(agent) ? agent : null;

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

  // Turn query results into simple lookups: { analytics: 6, support: 2, ... }
  const today: Record<string, number> = {};
  for (const r of usageToday.rows) today[r.agent] = Number(r.count);
  const allTime: Record<string, number> = {};
  for (const r of totals.rows) allTime[r.agent] = Number(r.count);

  return (
    <div className="w-full max-w-5xl flex flex-col gap-6 text-slate-800">
      {/* Usage cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {AGENTS.map((a) => {
          const used = today[a] ?? 0;
          const percent = Math.min(100, Math.round((used / DAILY_LIMIT) * 100));
          const barColor = percent >= 80 ? "bg-red-500" : percent >= 50 ? "bg-orange-400" : "bg-green-500";
          return (
            <div key={a} className="bg-white rounded shadow p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className={`px-2 py-1 rounded text-sm font-medium ${agentInfo[a].color}`}>
                  {agentInfo[a].label}
                </span>
                <span className="text-xs text-slate-500">{agentInfo[a].model}</span>
              </div>
              <p className="text-sm text-slate-500">Used today</p>
              <p className="text-2xl font-bold">
                {used} <span className="text-base font-normal text-slate-500">/ {DAILY_LIMIT}</span>
              </p>
              <div className="w-full bg-slate-200 rounded h-2">
                <div className={`${barColor} h-2 rounded`} style={{ width: `${percent}%` }} />
              </div>
              <p className="text-xs text-slate-500">All time: {allTime[a] ?? 0} requests</p>
            </div>
          );
        })}
      </section>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 text-sm">
        <Link
          href="/agents"
          className={`px-3 py-1 rounded-full border ${!filter ? "bg-blue-700 text-white" : "bg-white"}`}
        >
          All
        </Link>
        {AGENTS.map((a) => (
          <Link
            key={a}
            href={`/agents?agent=${a}`}
            className={`px-3 py-1 rounded-full border ${filter === a ? "bg-blue-700 text-white" : "bg-white"}`}
          >
            {agentInfo[a].label}
          </Link>
        ))}
      </div>

      {/* Activity list */}
      {logs.rows.length === 0 ? (
        <p className="text-slate-500">No AI activity yet.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {logs.rows.map((log) => (
            <div key={log.id} className="bg-white rounded shadow p-4 flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className={`px-2 py-1 rounded font-medium ${agentInfo[log.agent]?.color ?? "bg-slate-100"}`}>
                  {agentInfo[log.agent]?.label ?? log.agent}
                </span>
                <span className="text-slate-500 ml-auto">
                  {new Date(log.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                </span>
              </div>

              <p>
                <strong>Asked:</strong> {log.user_message}
              </p>

              <p className="whitespace-pre-wrap text-slate-700">
                <strong>Result:</strong> {readableResult(log.agent, log.result)}
              </p>

              {log.tool_called && (
                <details className="text-xs">
                  <summary className="cursor-pointer text-blue-700">🔍 SQL the agent ran</summary>
                  <pre className="mt-2 bg-slate-800 text-green-300 p-2 rounded overflow-x-auto whitespace-pre-wrap">
                    {log.tool_called}
                  </pre>
                </details>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AgentsPage({
  searchParams,
}: {
  searchParams: Promise<{ agent?: string }>;
}) {
  return (
    <main className="min-h-screen bg-slate-50 p-8 flex flex-col items-center gap-6">
      <h1 className="text-3xl font-bold text-blue-700">AI Activity</h1>
      <p className="text-slate-600">Everything the AI agents did: questions, SQL, answers and daily usage.</p>
      <Suspense fallback={<p className="text-slate-600">Loading activity...</p>}>
        <AgentsContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}