"use client";

import { useActionState } from "react";
import { createTicket, type TicketFormState } from "./actions";

export default function NewTicketForm() {
  const [state, formAction, pending] = useActionState(createTicket, {} as TicketFormState);

  return (
    <form
      action={formAction}
      className="bg-white shadow rounded p-6 flex flex-col gap-4 text-slate-800 w-full max-w-5xl"
    >
      <h2 className="text-xl font-semibold">Raise a ticket</h2>

      <label className="flex flex-col text-sm">
        Title
        <input
          name="title"
          placeholder="e.g. Can't see my patients"
          className="border rounded p-2 mt-1"
        />
      </label>

      <label className="flex flex-col text-sm">
        Describe the problem
        <textarea
          name="description"
          rows={3}
          placeholder="What happened? What did you expect?"
          className="border rounded p-2 mt-1"
        />
      </label>

      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col text-sm">
          Priority
          <select name="priority" defaultValue="" className="border rounded p-2 mt-1">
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
          className="bg-blue-700 text-white px-4 py-2 rounded disabled:opacity-50"
        >
          {pending ? "Submitting..." : "Submit ticket"}
        </button>
      </div>

      {state.error && <p className="text-red-600">{state.error}</p>}
      {state.success && <p className="text-green-700">{state.success}</p>}
    </form>
  );
}