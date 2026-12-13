import { Suspense } from "react";
import { pool } from "@/lib/db";
import { loginAs } from "./actions";
import { Pill, type Tone } from "../ui";

// What each role can do, in plain words
const ROLES: Record<string, { tone: Tone; text: string }> = {
  admin: { tone: "info", text: "Sees everything. Manages tickets, approves AI fixes and views the audit log." },
  coordinator: { tone: "good", text: "Works at one hospital. Adds patients and updates their status there only." },
  viewer: { tone: "neutral", text: "Read-only access to all trial data, like a trial monitor or sponsor." },
};

async function UserChoices() {
  // Same query as before
  const users = await pool.query(`
    SELECT u.id, u.name, u.role, s.hospital_name
    FROM users u
    LEFT JOIN sites s ON s.id = u.site_id
    ORDER BY u.id
  `);

  return (
    <div className="flex flex-col gap-3">
      {users.rows.map((u) => {
        const role = ROLES[u.role] ?? ROLES.viewer;
        const firstName = String(u.name).split(" (")[0];
        return (
          <form key={u.id} action={loginAs}>
            <input type="hidden" name="userId" value={u.id} />
            <button className="group flex w-full cursor-pointer items-center gap-3 rounded-md border border-line bg-card px-4 py-3 text-left transition-shadow hover:shadow-md">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft font-bold text-brand">
                {firstName.charAt(0)}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{firstName}</span>
                  <Pill tone={role.tone}>{u.role}</Pill>
                  {u.hospital_name && <span className="text-xs text-ink-3">{u.hospital_name}</span>}
                </span>
                <span className="text-[13px] text-ink-2">{role.text}</span>
              </span>
              <span className="text-ink-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true">→</span>
            </button>
          </form>
        );
      })}
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      {/* Left: what TrialOps is */}
      <section className="flex flex-col justify-between gap-10 border-b border-line bg-card px-8 py-10 lg:border-r lg:border-b-0 lg:px-14 lg:py-14">
        <div className="flex items-center gap-2.5">
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h6" />
            <path d="M14 3v6l2.2 4" />
            <path d="M18 15v6M15 18h6" className="text-brand" stroke="currentColor" />
          </svg>
          <span className="flex flex-col">
            <span className="text-lg font-bold">TrialOps</span>
            <span className="text-xs text-ink-3">Clinical Trial Management</span>
          </span>
        </div>

        <div className="flex max-w-lg flex-col gap-5">
          <h1 className="font-serif text-[40px] font-semibold leading-tight">
            Run clinical trials with <span className="italic text-brand">clear eyes.</span>
          </h1>
          <p className="text-ink-2">
            A mini clinical trial management system: hospitals, patients, visits, side effects,
            support tickets with SLAs, a full audit trail, and three AI agents.
          </p>
          <ul className="flex flex-col gap-2 text-sm text-ink-2">
            <li>✓ Role-based access: admin, coordinator, viewer</li>
            <li>✓ Every change recorded in an audit log</li>
            <li>✓ AI agents that answer from real data and need human approval to change it</li>
          </ul>
        </div>

        <p className="text-xs text-ink-3">
          Built by Vishnu MP · Demo only: all hospitals and patients are fictional.
        </p>
      </section>

      {/* Right: choose a demo user */}
      <section className="flex flex-col justify-center gap-4 px-8 py-10 lg:px-14">
        <div className="flex flex-col gap-1">
          <h2 className="font-serif text-2xl font-semibold">Choose a demo user</h2>
          <p className="text-sm text-ink-2">Each user sees the app differently. Try more than one.</p>
        </div>
        <Suspense fallback={<p className="text-ink-2">Loading users...</p>}>
          <UserChoices />
        </Suspense>
      </section>
    </main>
  );
}