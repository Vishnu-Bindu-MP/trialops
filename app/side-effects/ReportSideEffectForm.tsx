"use client";

import { useActionState } from "react";
import { reportSideEffect, type SideEffectFormState } from "./actions";

type Patient = { id: number; subject_code: string; hospital_name: string };

const field = "mt-1 rounded-md border border-line bg-card px-3 py-2 text-sm text-ink";
const label = "flex flex-col text-[13px] font-medium text-ink-2";

export default function ReportSideEffectForm({ patients }: { patients: Patient[] }) {
  const [state, formAction, pending] = useActionState(reportSideEffect, {} as SideEffectFormState);

  return (
    <form action={formAction} className="flex flex-col gap-3 rounded-md border border-line bg-card px-5 py-4">
      <div className="flex flex-col gap-0.5">
        <h2 className="font-serif text-xl font-semibold">Report a side effect</h2>
        <span className="text-xs text-ink-3">Record anything unusual a patient experiences.</span>
      </div>

      <label className={label}>
        Patient
        <select name="subjectId" defaultValue="" className={`${field} min-h-10`}>
          <option value="" disabled>Choose...</option>
          {patients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.subject_code} · {p.hospital_name}
            </option>
          ))}
        </select>
      </label>

      <label className={label}>
        Severity
        <select name="severity" defaultValue="" className={`${field} min-h-10`}>
          <option value="" disabled>Choose...</option>
          <option value="mild">Mild: small discomfort</option>
          <option value="moderate">Moderate: affects daily life</option>
          <option value="serious">Serious: dangerous or hospital stay</option>
        </select>
      </label>

      <label className={label}>
        What happened?
        <textarea name="description" rows={3} placeholder="e.g. Dizziness 2 hours after dose" className={field} />
      </label>

      <button
        type="submit"
        disabled={pending}
        className="min-h-10 cursor-pointer rounded-md bg-ink px-4 text-sm font-semibold text-white disabled:opacity-50"
      >
        {pending ? "Saving..." : "Report side effect"}
      </button>

      {state.error && <p className="text-sm font-semibold text-critical">! {state.error}</p>}
      {state.success && <p className="text-sm font-semibold text-good">✓ {state.success}</p>}
    </form>
  );
}