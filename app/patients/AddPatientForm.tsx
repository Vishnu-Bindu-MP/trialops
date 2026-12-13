"use client";

import { useActionState } from "react";
import { addPatient, type FormState } from "./actions";

type Site = { id: number; hospital_name: string };

const field = "mt-1 min-h-10 rounded-md border border-line bg-card px-3 text-sm text-ink";
const label = "flex flex-col text-[13px] font-medium text-ink-2";

export default function AddPatientForm({ sites }: { sites: Site[] }) {
  const [state, formAction, pending] = useActionState(addPatient, {} as FormState);

  // Coordinators have only one hospital, so pick it for them
  const onlySite = sites.length === 1 ? String(sites[0].id) : "";

  return (
    <form action={formAction} className="flex flex-col gap-3 rounded-md border border-line bg-card px-5 py-4">
      <div className="flex flex-wrap items-baseline gap-2.5">
        <h2 className="font-serif text-xl font-semibold">Add a patient</h2>
        <span className="text-xs text-ink-3">New patients start as screening · age 18–80</span>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <label className={label}>
          Hospital
          <select name="siteId" defaultValue={onlySite} className={field}>
            <option value="" disabled>Choose...</option>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>{s.hospital_name}</option>
            ))}
          </select>
        </label>

        <label className={label}>
          Age
          <input name="age" type="number" min={18} max={80} className={`${field} w-24`} />
        </label>

        <label className={label}>
          Gender
          <select name="gender" defaultValue="" className={field}>
            <option value="" disabled>Choose...</option>
            <option value="M">M</option>
            <option value="F">F</option>
          </select>
        </label>

        <button
          type="submit"
          disabled={pending}
          className="min-h-10 cursor-pointer rounded-md bg-ink px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          {pending ? "Adding..." : "Add patient"}
        </button>
      </div>

      {state.error && <p className="text-sm font-semibold text-critical">! {state.error}</p>}
      {state.success && <p className="text-sm font-semibold text-good">✓ {state.success}</p>}
    </form>
  );
}