"use client";

import { useActionState, useEffect, useState } from "react";
import { createTrial, updateTrial, type SetupState } from "./actions";

type Trial = { id: number; name: string; drug_name: string; target_patients: number; status: string };

const field = "mt-1 min-h-9 rounded-md border border-line bg-card px-2.5 text-sm text-ink";
const label = "flex flex-col text-xs font-medium text-ink-2";

export default function TrialForm({ trial }: { trial?: Trial }) {
  const editing = Boolean(trial);
  const [state, formAction, pending] = useActionState(editing ? updateTrial : createTrial, {} as SetupState);
  const [open, setOpen] = useState(!editing);

  // After a successful edit, close the form
  useEffect(() => {
    if (editing && state.success) setOpen(false);
  }, [state, editing]);

  if (editing && !open) {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="cursor-pointer rounded-md px-2 py-1 text-[13px] font-semibold text-link hover:bg-page"
        >
          Edit trial
        </button>
        {state.success && <span className="text-xs font-semibold text-good">✓ {state.success}</span>}
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className={`flex flex-col gap-2.5 ${editing ? "rounded-md border border-line bg-page p-3" : "rounded-md border border-line bg-card px-5 py-4"}`}
    >
      {!editing && (
        <div className="flex flex-col gap-0.5">
          <h2 className="font-serif text-xl font-semibold">Add a trial</h2>
          <span className="text-xs text-ink-3">New trials start as Active (recruiting).</span>
        </div>
      )}
      {trial && <input type="hidden" name="trialId" value={trial.id} />}

      <label className={label}>
        Trial name
        <input name="name" defaultValue={trial?.name} placeholder="e.g. Hypertension Study 2027" className={field} />
      </label>
      <label className={label}>
        Drug name
        <input name="drug" defaultValue={trial?.drug_name} placeholder="e.g. PressureLow" className={field} />
      </label>
      <label className={label}>
        Target patients
        <input name="target" type="number" min={1} max={10000} defaultValue={trial?.target_patients} className={field} />
      </label>

      {trial && (
        <label className={label}>
          Status
          <select name="status" defaultValue={trial.status} className={field}>
            <option value="active">Active (recruiting)</option>
            <option value="on_hold">On hold (no new patients)</option>
            <option value="completed">Completed (no new patients or hospitals)</option>
          </select>
        </label>
      )}

      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={pending}
          className="min-h-9 cursor-pointer rounded-md bg-ink px-3.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          {pending ? "Saving..." : editing ? "Save" : "Add trial"}
        </button>
        {editing && (
          <button type="button" onClick={() => setOpen(false)} className="cursor-pointer px-1 text-xs text-ink-3 hover:underline">
            Cancel
          </button>
        )}
      </div>

      {state.error && <p role="alert" className="text-sm font-semibold text-critical">! {state.error}</p>}
      {!editing && state.success && <p className="text-sm font-semibold text-good">✓ {state.success}</p>}
    </form>
  );
}