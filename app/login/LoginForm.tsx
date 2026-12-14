"use client";

import { useActionState, useState } from "react";
import { login, type LoginState } from "./actions";

const field = "mt-1 min-h-11 rounded-md border border-line bg-card px-3 text-sm text-ink";
const label = "flex flex-col text-[13px] font-medium text-ink-2";

export default function LoginForm() {
  const [state, formAction, pending] = useActionState(login, {} as LoginState);
  // Keep the email typed in after a failed attempt (the password is cleared)
  const [email, setEmail] = useState("");

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <label className={label}>
        Email
        <input
          name="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name123@trialops.demo"
          className={field}
        />
      </label>

      <label className={label}>
        Password
        <input name="password" type="password" autoComplete="current-password" required className={field} />
      </label>

      <button
        type="submit"
        disabled={pending}
        className="min-h-11 cursor-pointer rounded-md bg-ink px-4 text-sm font-semibold text-white disabled:opacity-50"
      >
        {pending ? "Signing in..." : "Sign in"}
      </button>

      {state.error && (
        <p role="alert" className="text-sm font-semibold text-critical">! {state.error}</p>
      )}
    </form>
  );
}