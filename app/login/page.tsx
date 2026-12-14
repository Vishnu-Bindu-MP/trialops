import { Suspense } from "react";
import LoginForm from "./LoginForm";
import RedirectIfLoggedIn from "./RedirectIfLoggedIn";
import { Pill } from "../ui";

export default function LoginPage() {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      {/* If someone is already logged in, send them to the dashboard */}
      <Suspense fallback={null}>
        <RedirectIfLoggedIn />
      </Suspense>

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

      {/* Right: sign in */}
      <section className="flex flex-col justify-center gap-5 px-8 py-10 lg:px-14">
        <div className="flex flex-col gap-1">
          <h2 className="font-serif text-2xl font-semibold">Sign in</h2>
          <p className="text-sm text-ink-2">Demo access is shared privately with interviewers.</p>
        </div>

        <div className="max-w-sm">
          <LoginForm />
        </div>

        <div className="flex max-w-sm flex-col gap-2 border-t border-line pt-4 text-[13px] text-ink-2">
          <span className="font-semibold text-ink">Demo accounts by role</span>
          <p className="flex flex-wrap items-center gap-2"><Pill tone="info">admin</Pill> sees everything, manages tickets, approves AI fixes</p>
          <p className="flex flex-wrap items-center gap-2"><Pill tone="good">coordinator</Pill> works at one hospital only</p>
          <p className="flex flex-wrap items-center gap-2"><Pill tone="neutral">viewer</Pill> read-only access to all data</p>
          <p className="text-xs text-ink-3">Accounts lock for 15 minutes after 5 wrong passwords.</p>
        </div>
      </section>
    </main>
  );
}