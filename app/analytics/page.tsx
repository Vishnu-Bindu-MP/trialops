import { Suspense } from "react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import AnalyticsChat from "./AnalyticsChat";

async function AnalyticsContent() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="text-slate-700">
        Please <Link href="/login" className="text-blue-700 underline">log in</Link> to use the Analytics Agent.
      </p>
    );
  }
  if (user.role === "coordinator") {
    return (
      <p className="bg-yellow-50 border border-yellow-200 text-yellow-800 rounded p-3 max-w-3xl">
        🔒 The Analytics Agent sees data from all hospitals, so it's only available to admins and viewers.
      </p>
    );
  }
  return <AnalyticsChat />;
}

export default function AnalyticsPage() {
  return (
    <main className="min-h-screen bg-slate-50 p-8 flex flex-col items-center gap-6">
      <h1 className="text-3xl font-bold text-blue-700">Analytics Agent</h1>
      <p className="text-slate-600">
        Ask questions in plain English. The AI writes SQL, runs it safely (read-only) and answers from real data.
      </p>
      <Suspense fallback={<p className="text-slate-600">Loading...</p>}>
        <AnalyticsContent />
      </Suspense>
    </main>
  );
}