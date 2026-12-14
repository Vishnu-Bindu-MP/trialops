"use client";

import { useActionState } from "react";
import { changePassword, type PasswordState } from "./actions";

const field = "mt-1 min-h-11 rounded-md border border-line bg-card px-3 text-sm text-ink";
const label = "flex flex-col text-[13px] font-medium text-ink-2";

export default function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState(changePassword, {} as PasswordState);

  return (
    <form action={formAction} className="flex flex-col gap-3 rounded-md border border-line bg-card px-5 py-4">
      <label className={label}>
        Current password
        <input name="current" type="password" autoComplete="current-password" required className={field} />
      </label>
      <label className={label}>
        New password
        <input name="next" type="password" autoComplete="new-password" required className={field} />
      </label>
      <label className={label}>
        Repeat new password
        <input name="confirm" type="password" autoComplete="new-password" required className={field} />
      </label>

      <p className="text-xs text-ink-3">At least 10 characters, with at least one letter and one number.</p>

      <button
        type="submit"
        disabled={pending}
        className="min-h-11 cursor-pointer rounded-md bg-ink px-4 text-sm font-semibold text-white disabled:opacity-50"
      >
        {pending ? "Saving..." : "Change password"}
      </button>

      {state.error && <p role="alert" className="text-sm font-semibold text-critical">! {state.error}</p>}
      {state.success && <p className="text-sm font-semibold text-good">✓ {state.success}</p>}
    </form>
  );
}