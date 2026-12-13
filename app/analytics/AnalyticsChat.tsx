"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { askAnalytics } from "./actions";

type Message = { role: "user" | "agent"; content: string; queries?: string[] };

const SUGGESTIONS = [
  "Which hospital is furthest behind on enrollment?",
  "How many serious side effects are there, and at which hospitals?",
  "How many open tickets are overdue?",
  "What is the average age of enrolled patients?",
];

export default function AnalyticsChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const bottomRef = useRef<HTMLDivElement>(null);

  // Scroll to the newest message whenever the chat changes
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, pending, error]);

  function send(text: string) {
    const question = text.trim();
    if (!question || pending) return;

    setError("");
    setInput("");
    setMessages((m) => [...m, { role: "user", content: question }]);

    startTransition(async () => {
      const result = await askAnalytics(question);
      if (result.answer) {
        setMessages((m) => [
          ...m,
          { role: "agent", content: result.answer!, queries: result.queries },
        ]);
      } else {
        setError(result.error ?? "Something went wrong.");
      }
    });
  }

  return (
    <div className="flex h-[calc(100vh-150px)] min-h-[420px] flex-col rounded-md border border-line bg-card">
      {/* Messages */}
      <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-5 py-4">
        {messages.length === 0 && (
          <div className="flex flex-col gap-3 text-ink-2">
            <p>Ask me anything about the trial data. Try one of these:</p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="cursor-pointer rounded-full border border-line bg-page px-3 py-1.5 text-left text-sm text-ink hover:border-ink-3"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div
            key={i}
            className={`max-w-[85%] whitespace-pre-wrap rounded-lg px-4 py-2.5 text-sm leading-relaxed ${
              m.role === "user"
                ? "self-end bg-ink text-white"
                : "self-start border border-line bg-page text-ink"
            }`}
          >
            {m.content}

            {m.queries && m.queries.length > 0 && (
              <details className="mt-2 text-xs">
                <summary className="cursor-pointer font-semibold text-link">
                  Show SQL used ({m.queries.length})
                </summary>
                {m.queries.map((sql, j) => (
                  <pre key={j} className="mt-2 overflow-x-auto rounded-md bg-ink p-3 font-mono text-[12px] leading-relaxed text-white/90">
                    {sql}
                  </pre>
                ))}
              </details>
            )}
          </div>
        ))}

        {pending && (
          <div className="self-start animate-pulse rounded-lg border border-line bg-page px-4 py-2.5 text-sm text-ink-3">
            Querying the database…
          </div>
        )}
        {error && <p className="text-sm font-semibold text-critical">! {error}</p>}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="flex gap-2 border-t border-line px-4 py-3"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about patients, hospitals, side effects, tickets..."
          aria-label="Your question"
          className="min-h-10 flex-1 rounded-md border border-line bg-card px-3 text-sm text-ink"
        />
        <button
          type="submit"
          disabled={pending}
          className="min-h-10 cursor-pointer rounded-md bg-ink px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          Ask
        </button>
      </form>
    </div>
  );
}