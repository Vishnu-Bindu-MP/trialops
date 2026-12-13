"use client";

import { useState, useTransition } from "react";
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
    <div className="w-full max-w-3xl bg-white shadow rounded flex flex-col text-slate-800">
      <div className="p-6 flex flex-col gap-4 min-h-[300px] max-h-[550px] overflow-y-auto">
        {messages.length === 0 && (
          <div className="text-slate-500">
            <p className="mb-3">📊 Ask me anything about the trial data. Try:</p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="border rounded-full px-3 py-1 text-sm hover:bg-blue-50"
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
            className={`max-w-[85%] rounded-lg px-4 py-2 whitespace-pre-wrap ${
              m.role === "user" ? "self-end bg-blue-700 text-white" : "self-start bg-slate-100"
            }`}
          >
            {m.content}

            {m.queries && m.queries.length > 0 && (
              <details className="mt-2 text-xs">
                <summary className="cursor-pointer text-blue-700">
                  🔍 Show SQL used ({m.queries.length})
                </summary>
                {m.queries.map((sql, j) => (
                  <pre key={j} className="mt-2 bg-slate-800 text-green-300 p-2 rounded overflow-x-auto">
                    {sql}
                  </pre>
                ))}
              </details>
            )}
          </div>
        ))}

        {pending && (
          <div className="self-start bg-slate-100 rounded-lg px-4 py-2">
            Querying the database...
          </div>
        )}
        {error && <p className="text-red-600">{error}</p>}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="border-t p-4 flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about patients, hospitals, side effects, tickets..."
          className="flex-1 border rounded p-2"
        />
        <button
          type="submit"
          disabled={pending}
          className="bg-blue-700 text-white px-4 py-2 rounded disabled:opacity-50"
        >
          Ask
        </button>
      </form>
    </div>
  );
}