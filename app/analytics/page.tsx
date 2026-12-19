import { Suspense } from "react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import AnalyticsChat from "./AnalyticsChat";
import { PageHeader, Pill } from "../ui";
export const metadata = { title: "Analytics Agent" };

async function AnalyticsContent() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="text-ink-2">
        Please <Link href="/login" className="text-link underline">log in</Link> to use the Analytics Agent.
      </p>
    );
  }
  if (user.role === "coordinator") {
    return (
      <p className="flex flex-wrap items-center gap-2 rounded-md border border-line border-l-4 border-l-neutral-bar bg-card px-4 py-3 text-sm text-ink-2">
        <Pill tone="neutral">Locked</Pill>
        The Analytics Agent sees data from all hospitals, so it&apos;s only available to admins and viewers.
      </p>
    );
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-3">
      <div className="lg:col-span-2">
        {/* key = new user gets a brand-new, empty chat (no leftover answers) */}
        <AnalyticsChat key={user.id} />
      </div>

      {/* How the agent works (great for explaining in interviews) */}
      <aside className="flex flex-col gap-3 rounded-md border border-line bg-card px-5 py-4 text-sm">
        <h2 className="font-serif text-xl font-semibold">How it works</h2>
        <ol className="flex flex-col gap-2">
          {[
            ["You ask", "a question in plain English"],
            ["AI writes SQL", "a SELECT query for the trial database"],
            ["Safety checks", "read-only, one query, 5-second limit, max 50 rows"],
            ["AI answers", "using only the real rows it got back"],
          ].map(([title, text], i) => (
            <li key={title} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-page text-xs font-bold text-ink-2">
                {i + 1}
              </span>
              <span>
                <strong>{title}</strong> <span className="text-ink-2">{text}</span>
              </span>
            </li>
          ))}
        </ol>

        <p className="text-ink-2">
          Click <strong>Show SQL used</strong> under any answer to check exactly what it ran.
        </p>

        {/* items-start: the pill keeps its own size instead of stretching full width */}
        <div className="flex flex-col items-start gap-1.5">
          <Pill tone="neutral">– Won&apos;t do</Pill>
          <ul className="ml-4 list-disc text-ink-2">
            <li>Change or delete data</li>
            <li>Answer non-trial questions</li>
          </ul>
        </div>

        <p className="border-t border-line pt-3 text-xs text-ink-3">
          Uses Google Gemini (free tier). Limit: 15 questions per day for the whole app.
        </p>
      </aside>
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <main className="flex w-full flex-col gap-4 px-7 py-6">
      <PageHeader
        title="Analytics Agent"
        accent="Ask the data"
        subtitle="Plain-English questions, answered from real trial data"
      />
      <Suspense fallback={<p className="text-ink-2">Loading...</p>}>
        <AnalyticsContent />
      </Suspense>
    </main>
  );
}