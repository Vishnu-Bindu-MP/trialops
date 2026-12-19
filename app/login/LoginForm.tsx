"use client";

import { useActionState, useRef, useState } from "react";
import { login, type LoginState } from "./actions";

// One person in the hidden duty roster (name, email, role; never passwords)
export type RosterPerson = { name: string; email: string; role: string };

type RoleKey = "admin" | "coordinator" | "viewer";

// Symbol + colour + word for each role
const ROLES: Record<RoleKey, { label: string; colour: string; soft: string }> = {
  admin: { label: "Admin", colour: "#9a3f1c", soft: "#f6ebe4" },
  coordinator: { label: "Coordinator", colour: "#1e4e79", soft: "#e6eef5" },
  viewer: { label: "Viewer", colour: "#1f6b3a", soft: "#e9f3ec" },
};

function roleKey(role: string): RoleKey {
  const r = role.toLowerCase();
  if (r.includes("admin")) return "admin";
  if (r.includes("coord")) return "coordinator";
  return "viewer";
}

function RoleIcon({ role, size = 14 }: { role: RoleKey; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (role === "admin") {
    // Shield
    return (
      <svg {...common}>
        <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z" />
      </svg>
    );
  }
  if (role === "coordinator") {
    // Clipboard
    return (
      <svg {...common}>
        <rect x="6" y="4" width="12" height="17" rx="2" />
        <path d="M9 4h6v3H9zM9 12h6M9 16h4" />
      </svg>
    );
  }
  // Eye
  return (
    <svg {...common}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

// The heartbeat path (two beats, placed where they don't cover text)
const HEARTBEAT =
  "M0 100 H520 L550 100 L570 60 L590 140 L615 20 L640 180 L660 100 H1130 L1160 100 L1180 60 L1200 140 L1225 20 L1250 180 L1270 100 H1280";

const labelClass = "flex flex-col text-[12.5px] font-semibold tracking-[0.06em] text-[#6b6256]";

function firstName(name: string) {
  return name.trim().split(" ")[0] || name;
}

export default function LoginForm({ roster }: { roster: RosterPerson[] }) {
  const [state, formAction, pending] = useActionState(login, {} as LoginState);
  // Keep the email after a failed attempt (the password is cleared)
  const [email, setEmail] = useState("");
  const [picked, setPicked] = useState<{ name: string; role: RoleKey } | null>(null);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const lastTap = useRef(0);
  const passwordRef = useRef<HTMLInputElement>(null);

  const denied = Boolean(state.error) && !pending;

  // Colours change with the state: checking = blue, denied = red, normal = brand
  const lineColour = pending ? "#1e4e79" : denied ? "#b42318" : "#9a3f1c";
  const bandColour = pending ? "bg-[#1e4e79]" : denied ? "bg-[#a1221c]" : "bg-[#1f2328]";
  const bandText = pending ? "CHECKING BADGE…" : denied ? "ACCESS DENIED" : "TRIALOPS · STAFF ID";
  const inputBorder = denied ? "border-[#b42318]" : "border-[#ddd3c4]";
  const pickedRole = picked ? ROLES[picked.role] : null;

  // Hidden shortcut for reviewers: double-tap the "?" to open the roster.
  // (Timed by hand so it also works on phones.)
  function onAvatarTap() {
    if (roster.length === 0) return;
    const now = Date.now();
    if (now - lastTap.current < 450) {
      setRosterOpen((open) => !open);
      lastTap.current = 0;
    } else {
      lastTap.current = now;
    }
  }

  function pick(person: RosterPerson) {
    setEmail(person.email);
    setPicked({ name: firstName(person.name), role: roleKey(person.role) });
    setRosterOpen(false);
    passwordRef.current?.focus();
  }

  return (
    <>
      {/* Heartbeat across the bottom of the whole screen */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1280 200"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-4 h-20 w-full lg:bottom-16 lg:h-28"
      >
        <path d={HEARTBEAT} fill="none" stroke="#e2d3c1" strokeWidth="3" />
        <path
          className="heartbeat-line"
          d={HEARTBEAT}
          fill="none"
          stroke={lineColour}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ transition: "stroke 0.3s ease" }}
        />
      </svg>

      {/* The badge hangs from a string and swings (pauses while typing) */}
      <div
        className={`badge-hang flex w-full max-w-[500px] flex-col items-center ${
          rosterOpen || pending ? "is-still" : ""
        }`}
      >
        {/* Shorter string on phones, so the form sits higher */}
        <div aria-hidden="true" className="h-8 w-1 bg-gradient-to-b from-[#9a8f80] to-[#b9ac99] lg:h-[70px]" />
        <div aria-hidden="true" className="-mt-0.5 h-4 w-[54px] rounded-[5px] bg-[#cfc6b8]" />

        <div
          className={`relative w-full rounded-[20px] border-[1.5px] bg-[#fffdf9] shadow-[0_26px_60px_rgba(60,40,20,0.20)] transition-colors ${
            denied ? "border-[#c8322b]" : "border-[#e6ddd0]"
          }`}
        >
          <span aria-hidden="true" className="mx-auto mt-3.5 block h-2.5 w-14 rounded-[5px] bg-[#e4ddd2]" />
          <div
            className={`mt-3.5 py-[11px] text-center font-mono text-sm font-semibold tracking-[0.16em] text-white transition-colors ${bandColour}`}
          >
            {bandText}
          </div>

          <div className="flex items-center gap-[18px] px-6 pb-2 pt-[22px] lg:px-[34px]">
            {/* The "?" (double-tap for the roster). After picking: the role symbol.
                touch-manipulation: stops the phone's "double-tap to zoom" from eating the second tap */}
            <span
              onClick={onAvatarTap}
              className={`flex h-20 w-20 shrink-0 touch-manipulation select-none items-center justify-center rounded-full text-4xl ${
                picked ? "" : "border-2 border-dashed border-[#d6ccbd] bg-[#f1ece4] text-[#b3a998]"
              }`}
              style={{
                fontFamily: "var(--font-playfair)",
                fontWeight: 600,
                WebkitTapHighlightColor: "transparent",
                ...(pickedRole ? { background: pickedRole.soft, color: pickedRole.colour } : {}),
              }}
            >
              {picked ? <RoleIcon role={picked.role} size={36} /> : "?"}
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[28px] font-semibold leading-tight lg:text-[32px]" style={{ fontFamily: "var(--font-playfair)" }}>
                {picked ? picked.name : "Your badge"}
              </span>
              <span className="text-[15px] text-[#6b6256]">
                {pickedRole ? (
                  <span className="font-semibold" style={{ color: pickedRole.colour }}>
                    {pickedRole.label}
                  </span>
                ) : (
                  "Sign in with your work email"
                )}
              </span>
            </span>
          </div>

          {/* Hidden duty roster.
              Phone: opens INSIDE the badge (between name and email) and pushes the form down.
              Laptop: slides out to the left of the badge. */}
          {rosterOpen && roster.length > 0 && (
            <div className="roster-slip relative z-10 mx-6 mt-3 rounded-xl border border-[#e6ddd0] bg-[#fffdf9] shadow-[0_12px_30px_rgba(60,40,20,0.18)] lg:absolute lg:right-[calc(100%+24px)] lg:top-24 lg:mx-0 lg:mt-0 lg:w-[260px] lg:shadow-[0_22px_50px_rgba(60,40,20,0.22)]">
              <span aria-hidden="true" className="absolute -top-2 left-1/2 h-4 w-16 -translate-x-1/2 rounded-[5px] bg-[#9a8f80]" />
              <div className="border-b-2 border-[#1f2328] px-4 pb-2 pt-3.5 font-mono text-[11.5px] font-semibold tracking-[0.12em] text-[#6b6256]">
                DUTY ROSTER
              </div>
              <div className="grid grid-cols-2 gap-2 p-3.5">
                {roster.map((person) => {
                  const key = roleKey(person.role);
                  const r = ROLES[key];
                  return (
                    <button
                      key={person.email}
                      type="button"
                      onClick={() => pick(person)}
                      title={r.label}
                      className="flex min-h-10 cursor-pointer touch-manipulation items-center gap-2 rounded-full border border-[#e6ddd0] bg-white py-1.5 pl-1.5 pr-2.5 text-left text-[13.5px] font-semibold text-ink hover:bg-[#f6ebe4]"
                    >
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                        style={{ background: r.soft, color: r.colour }}
                      >
                        <RoleIcon role={key} size={13} />
                      </span>
                      <span className="truncate">{firstName(person.name)}</span>
                    </button>
                  );
                })}
              </div>
              {/* Key: what each symbol means */}
              <div className="flex flex-wrap gap-x-3 gap-y-1 border-t border-dashed border-[#ddd3c4] px-4 pb-3 pt-2 text-[11px] text-[#6b6256]">
                {(Object.keys(ROLES) as RoleKey[]).map((key) => (
                  <span key={key} className="flex items-center gap-1">
                    <span style={{ color: ROLES[key].colour }}>
                      <RoleIcon role={key} size={12} />
                    </span>
                    {ROLES[key].label}
                  </span>
                ))}
              </div>
            </div>
          )}

          <form action={formAction} className="flex flex-col gap-3.5 px-6 pt-3 lg:px-[34px]">
            <label className={labelClass}>
              WORK EMAIL
              <input
                name="email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setPicked(null);
                }}
                placeholder="you@trialops.demo"
                className={`mt-1.5 min-h-[52px] rounded-[10px] border-[1.5px] bg-white px-4 font-mono text-[15px] font-normal tracking-normal text-ink outline-none focus:border-[#1e4e79] focus:shadow-[0_0_0_3px_rgba(30,78,121,0.18)] ${inputBorder}`}
              />
            </label>

            <label className={labelClass}>
              PASSWORD
              <input
                ref={passwordRef}
                name="password"
                type="password"
                autoComplete="current-password"
                required
                placeholder="••••••••••"
                className={`mt-1.5 min-h-[52px] rounded-[10px] border-[1.5px] bg-white px-4 text-[15px] font-normal tracking-normal text-ink outline-none focus:border-[#1e4e79] focus:shadow-[0_0_0_3px_rgba(30,78,121,0.18)] ${inputBorder}`}
              />
            </label>

            {denied && (
              <p role="alert" className="m-0 rounded-lg bg-[#fbeceb] px-3 py-2.5 text-sm font-semibold text-[#a1221c]">
                ▲ {state.error}
              </p>
            )}

            <button
              type="submit"
              disabled={pending}
              className="min-h-14 cursor-pointer rounded-[10px] bg-[#1f2328] text-[17px] font-semibold text-white disabled:opacity-60"
            >
              {pending ? "Checking…" : "Tap in →"}
            </button>

            <button
              type="button"
              onClick={() => setForgotOpen((open) => !open)}
              className="self-start cursor-pointer py-1 text-sm font-semibold text-[#1e4e79]"
            >
              Forgot password?
            </button>

            {forgotOpen && (
              <p className="m-0 rounded-[10px] bg-[#f3eee6] px-3.5 py-3 text-sm leading-relaxed text-[#3a3f45]">
                Ask your TrialOps admin to reset it. You&apos;ll get a temporary password and choose your own
                when you sign in. Passwords are never sent by email.
              </p>
            )}
          </form>

          {/* Decorative barcode */}
          <span
            aria-hidden="true"
            className="mx-6 mb-[22px] mt-[18px] block h-[26px] lg:mx-[34px]"
            style={{
              background:
                "repeating-linear-gradient(90deg, #1f2328 0 2px, transparent 2px 4px, #1f2328 4px 5px, transparent 5px 8px, #1f2328 8px 11px, transparent 11px 12px)",
            }}
          />
        </div>
      </div>
    </>
  );
}