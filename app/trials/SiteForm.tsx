"use client";

import { useActionState, useEffect, useState } from "react";
import { createSite, updateSite, type SetupState } from "./actions";

type Site = { id: number; hospital_name: string; city: string; enrollment_target: number };
type TrialOption = { id: number; name: string; status: string };

const field = "mt-1 min-h-9 rounded-md border border-line bg-card px-2.5 text-sm text-ink";
const label = "flex flex-col text-xs font-medium text-ink-2";

export default function SiteForm({ site, trials }: { site?: Site; trials?: TrialOption[] }) {
  const editing = Boolean(site);
  const [state, formAction, pending] = useActionState(editing ? updateSite : createSite, {} as SetupState);
  const [open, setOpen] = useState(!editing);

  useEffect(() => {
    if (editing && state.success) setOpen(false);
  }, [state, editing]);

  if (editing && !open) {
    return (
      <div className="flex flex-col items-start gap-1">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="cursor-pointer rounded-md px-2 py-1 text-[13px] font-semibold text-link hover:bg-page"
        >
          Edit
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
          <h2 className="font-serif text-xl font-semibold">Add a hospital</h2>
          <span className="text-xs text-ink-3">Then give it a coordinator on the Users page.</span>
        </div>
      )}
      {site && <input type="hidden" name="siteId" value={site.id} />}

      {!editing && trials && (
        <label className={label}>
          Trial
          <select name="trialId" defaultValue="" className={field}>
            <option value="" disabled>Choose...</option>
            {trials
              .filter((t) => t.status !== "completed")
              .map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
          </select>
        </label>
      )}

      <label className={label}>
        Hospital name
        <input name="hospitalName" defaultValue={site?.hospital_name} placeholder="e.g. Riverside Hospital" className={field} />
      </label>
      <label className={label}>
        City
        <input name="city" defaultValue={site?.city} placeholder="e.g. Pune" className={field} />
      </label>
      <label className={label}>
        Enrollment target
        <input name="target" type="number" min={1} max={1000} defaultValue={site?.enrollment_target} className={field} />
      </label>

      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={pending}
          className="min-h-9 cursor-pointer rounded-md bg-ink px-3.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          {pending ? "Saving..." : editing ? "Save" : "Add hospital"}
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