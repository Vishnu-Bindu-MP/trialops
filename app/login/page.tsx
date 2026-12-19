import { Suspense } from "react";
import { connection } from "next/server";
import { pool } from "@/lib/db";
import LoginForm, { type RosterPerson } from "./LoginForm";
import RedirectIfLoggedIn from "./RedirectIfLoggedIn";
import "./login.css";
export const metadata = { title: "Sign in" };

// Hidden duty roster for reviewers: everyone ACTIVE, name + email + role only.
// Read fresh from the database on every visit, so it updates by itself.
// Turned on/off with DEMO_ROSTER=on in .env.local / Vercel. Off = empty list.
async function getRoster(): Promise<RosterPerson[]> {
  if (process.env.DEMO_ROSTER !== "on") return [];
  await connection();
  const result = await pool.query(
    "SELECT name, email, role FROM users WHERE active = true AND password_hash IS NOT NULL ORDER BY id"
  );
  return result.rows.map((row) => ({
    name: String(row.name),
    email: String(row.email),
    role: String(row.role),
  }));
}

async function BadgeWithRoster() {
  const roster = await getRoster();
  return <LoginForm roster={roster} />;
}

const playfair = { fontFamily: "var(--font-playfair)" };

export default function LoginPage() {
  return (
    <main
      className="relative flex min-h-screen flex-col overflow-hidden bg-[#f3eee6] text-ink lg:flex-row"
      style={{
        backgroundImage:
          "radial-gradient(800px 520px at 90% 0%, #f6d9c6 0%, rgba(246,217,198,0) 70%), radial-gradient(760px 560px at 5% 100%, #d4dfcf 0%, rgba(212,223,207,0) 70%)",
      }}
    >
      {/* Logged-in users go straight to the dashboard */}
      <Suspense>
        <RedirectIfLoggedIn />
      </Suspense>

      {/* Left: what TrialOps is */}
      <section className="flex min-w-0 flex-1 flex-col justify-between gap-8 px-6 py-10 lg:py-11 lg:pl-16 lg:pr-6">
        <div className="flex items-center gap-3">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#1f2328" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h6" />
            <path d="M14 3v6l2.2 4" />
            <path d="M18 15v6M15 18h6" stroke="#9a3f1c" />
          </svg>
          <span className="flex flex-col">
            <span className="text-[21px] font-bold">TrialOps</span>
            <span className="text-[13px] text-[#6b6256]">Clinical Trial Management</span>
          </span>
        </div>

        <div className="flex max-w-[540px] flex-col gap-[22px]">
          <span className="font-mono text-[13.5px] tracking-[0.12em] text-[#6b6256]">STAFF ENTRANCE</span>
          <h1 className="m-0 text-5xl font-semibold leading-[1.02] lg:text-[66px]" style={playfair}>
            Who&rsquo;s on shift <span className="italic text-[#9a3f1c]">today?</span>
          </h1>
          <p className="m-0 text-lg leading-relaxed text-[#4f473d]">
            TrialOps manages clinical trials across hospitals: patients, visits, side effects, support tickets
            and a full audit trail, with AI agents that need human approval before changing anything.
          </p>
          <div className="flex flex-col gap-2 font-mono text-sm text-[#4f473d]">
            <span>→ role-based access for admins, coordinators and viewers</span>
            <span>→ every change audited: who, what, when</span>
            <span>→ passwords hashed, sessions signed, accounts lock after 5 tries</span>
          </div>
        </div>

        <p className="m-0 text-[13px] text-[#6b6256]">
          Built by Vishnu MP · All hospitals and patients are fictional.
        </p>
      </section>

      {/* Right: the hanging staff badge */}
      <section className="flex min-w-0 flex-1 flex-col items-center px-6 pb-10 lg:pl-6 lg:pr-14">
        <Suspense fallback={<LoginForm roster={[]} />}>
          <BadgeWithRoster />
        </Suspense>
        <p className="mt-[22px] text-center text-[13.5px] text-[#6b6256]">
          Demo access is shared privately with interviewers.
        </p>
      </section>
    </main>
  );
}