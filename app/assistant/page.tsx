import { Suspense } from "react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import ChatBox from "./ChatBox";
import { PageHeader, Pill } from "../ui";
export const metadata = { title: "AI Assistant" };

async function AssistantContent() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="text-ink-2">
        Please <Link href="/login" className="text-link underline">log in</Link> to use the assistant.
      </p>
    );
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-3">
      <div className="lg:col-span-2">
        {/* key = new user gets a brand-new, empty chat (no leftover messages) */}
        <ChatBox key={user.id} />
      </div>

      {/* What this assistant can and can't do */}
      <aside className="flex flex-col gap-3 rounded-md border border-line bg-card px-5 py-4 text-sm">
        <h2 className="font-serif text-xl font-semibold">About this assistant</h2>

        <div className="flex flex-col gap-1.5">
          <Pill tone="good">✓ Can help with</Pill>
          <ul className="ml-4 list-disc text-ink-2">
            <li>How to use TrialOps pages</li>
            <li>Roles: admin, coordinator, viewer</li>
            <li>Ticket priorities and SLA times</li>
            <li>Clinical trial terms (screening, adverse event…)</li>
          </ul>
        </div>

        <div className="flex flex-col gap-1.5">
          <Pill tone="neutral">– Can&apos;t do</Pill>
          <ul className="ml-4 list-disc text-ink-2">
            <li>Look up live patient numbers</li>
            <li>Change any data</li>
          </ul>
        </div>

        {user.role !== "coordinator" && (
          <p className="text-ink-2">
            Need real numbers? Ask the{" "}
            <Link href="/analytics" className="font-semibold text-link hover:underline">Analytics Agent →</Link>
          </p>
        )}

        <p className="border-t border-line pt-3 text-xs text-ink-3">
          Uses Google Gemini (free tier). Limit: 15 questions per day for the whole app.
        </p>
      </aside>
    </div>
  );
}

export default function AssistantPage() {
  return (
    <main className="flex w-full flex-col gap-4 px-7 py-6">
      <PageHeader
        title="AI Assistant"
        accent="Help"
        subtitle="Ask about TrialOps or clinical trial terms"
      />
      <Suspense fallback={<p className="text-ink-2">Loading...</p>}>
        <AssistantContent />
      </Suspense>
    </main>
  );
}