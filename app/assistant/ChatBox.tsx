"use client";

import { useState, useTransition } from "react";
import { askAssistant, type ChatMessage } from "./actions";

const SUGGESTIONS = [
  "What is an SLA?",
  "What's the difference between screening and enrolled?",
  "Why does a clinical trial need an audit trail?",
];

export default function ChatBox() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function send(text: string) {
    const question = text.trim();
    if (!question || pending) return;

    setError("");
    setInput("");
    const history = messages;
    setMessages([...history, { role: "user", content: question }]);

    startTransition(async () => {
      const result = await askAssistant(history, question);
      if (result.answer) {
        setMessages((m) => [...m, { role: "assistant", content: result.answer! }]);
      } else {
        setError(result.error ?? "Something went wrong.");
      }
    });
  }

  return (
    <div className="w-full max-w-3xl bg-white shadow rounded flex flex-col text-slate-800">
      {/* Messages */}
      <div className="p-6 flex flex-col gap-4 min-h-[300px] max-h-[500px] overflow-y-auto">
        {messages.length === 0 && (
          <div className="text-slate-500">
            <p className="mb-3">👋 Hi! Ask me about TrialOps or clinical trial terms. Try:</p>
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
            className={`max-w-[80%] rounded-lg px-4 py-2 whitespace-pre-wrap ${
              m.role === "user" ? "self-end bg-blue-700 text-white" : "self-start bg-slate-100"
            }`}
          >
            {m.content}
          </div>
        ))}

        {pending && <div className="self-start bg-slate-100 rounded-lg px-4 py-2">Thinking...</div>}
        {error && <p className="text-red-600">{error}</p>}
      </div>

      {/* Input */}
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
          placeholder="Ask a question..."
          className="flex-1 border rounded p-2"
        />
        <button
          type="submit"
          disabled={pending}
          className="bg-blue-700 text-white px-4 py-2 rounded disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </div>
  );
}