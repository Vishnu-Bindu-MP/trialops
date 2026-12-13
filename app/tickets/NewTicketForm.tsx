"use client";

import { useActionState } from "react";
import { createTicket, type TicketFormState } from "./actions";

const field = "mt-1 rounded-md border border-line bg-card px-3 py-2 text-sm text-ink";
const label = "flex flex-col text-[13px] font-medium text-ink-2";

export default function NewTicketForm() {
  const [state, formAction, pending] = useActionState(createTicket, {} as TicketFormState);

  return (
    <form action={formAction} className="flex flex-col gap-3 rounded-md border border-line bg-card px-5 py-4">
      <div className="flex flex-col gap-0.5">
        <h2 className="font-serif text-xl font-semibold">Raise a ticket</h2>
        <span className="text-xs text-ink-3">Something not working? Tell the support team.</span>
      </div>

      <label className={label}>
        Title
        <input name="title" placeholder="e.g. Can't see my patients" className={field} />
      </label>

      <label className={label}>
        Describe the problem
        <textarea
          name="description"
          rows={4}
          placeholder="What happened? What did you expect?"
          className={field}
        />
      </label>

      <label className={label}>
        Priority
        <select name="priority" defaultValue="" className={`${field} min-h-10`}>
          <option value="" disabled>Choose...</option>
          <option value="P1">P1 – Critical (fix in 4h)</option>
          <option value="P2">P2 – High (fix in 8h)</option>
          <option value="P3">P3 – Medium (fix in 24h)</option>
          <option value="P4">P4 – Low (fix in 72h)</option>
        </select>
      </label>

      <button
        type="submit"
        disabled={pending}
        className="min-h-10 cursor-pointer rounded-md bg-ink px-4 text-sm font-semibold text-white disabled:opacity-50"
      >
        {pending ? "Submitting..." : "Submit ticket"}
      </button>

      {state.error && <p className="text-sm font-semibold text-critical">! {state.error}</p>}
      {state.success && <p className="text-sm font-semibold text-good">✓ {state.success}</p>}
    </form>
  );
}