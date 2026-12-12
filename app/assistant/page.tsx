import { Suspense } from "react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import ChatBox from "./ChatBox";

async function AssistantContent() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="text-slate-700">
        Please <Link href="/login" className="text-blue-700 underline">log in</Link> to use the assistant.
      </p>
    );
  }
  return <ChatBox />;
}

export default function AssistantPage() {
  return (
    <main className="min-h-screen bg-slate-50 p-8 flex flex-col items-center gap-6">
      <h1 className="text-3xl font-bold text-blue-700">AI Assistant</h1>
      <p className="text-slate-600">Powered by Google Gemini</p>
      <Suspense fallback={<p className="text-slate-600">Loading...</p>}>
        <AssistantContent />
      </Suspense>
    </main>
  );
}