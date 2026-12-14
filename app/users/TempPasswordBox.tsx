"use client";

import { useEffect, useRef, useState } from "react";

export default function TempPasswordBox({ email, password }: { email?: string; password: string }) {
  // Which password was just copied (null = none). A NEW password never matches,
  // so it always starts as "Copy".
  const [copiedPassword, setCopiedPassword] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copied = copiedPassword === password;

  // Stop the timer if this box disappears
  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  async function copy() {
    await navigator.clipboard.writeText(password);
    setCopiedPassword(password);
    // After 2 seconds, go back to "Copy" so it can be copied again
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopiedPassword(null), 2000);
  }

  return (
    <div className="flex flex-col gap-1.5 rounded-md border border-line border-l-4 border-l-warn-bar bg-page px-3 py-2.5 text-sm">
      <span className="text-[11px] font-bold tracking-wide text-ink-2">TEMPORARY PASSWORD · SHOWN ONLY ONCE</span>
      <div className="flex items-center gap-2">
        <code className="font-mono text-[15px] font-semibold text-ink">{password}</code>
        <button
          type="button"
          onClick={copy}
          className="ml-auto cursor-pointer rounded-md border border-line bg-card px-2.5 py-1 text-xs font-semibold text-ink-2"
        >
          {copied ? "Copied ✓" : "Copy"}
        </button>
      </div>
      <span className="text-xs text-ink-3">
        Share it privately{email ? ` with ${email}` : ""}. They must choose their own password at first login.
      </span>
    </div>
  );
}