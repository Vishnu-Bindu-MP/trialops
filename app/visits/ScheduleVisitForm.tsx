"use client";

import { useActionState } from "react";
import { scheduleVisit, type ScheduleState } from "./actions";
import { VISIT_TYPES } from "./visitTypes";

type Patient = { id: number; subject_code: string; hospital_name: string };

const field = "mt-1 min-h-10 rounded-md border border-line bg-card px-3 text-sm text-ink";
const label = "flex flex-col text-[13px] font-medium text-ink-2";

export default function ScheduleVisitForm({ patients }: { patients: Patient[] }) {
  const [state, formAction, pending] = useActionState(scheduleVisit, {} as ScheduleState);

  return (
    <form action={formAction} className="flex flex-col gap-3 rounded-md border border-line bg-card px-5 py-4">
      <div className="flex flex-col gap-0.5">
        <h2 className="font-serif text-xl font-semibold">Schedule a visit</h2>
        <span className="text-xs text-ink-3">Withdrawn patients are not listed.</span>
      </div>

      <label className={label}>
        Patient
        <select name="subjectId" defaultValue="" className={field}>
          <option value="" disabled>Choose...</option>
          {patients.map((p) => (
            <option key={p.id} value={p.id}>{p.subject_code} · {p.hospital_name}</option>
          ))}
        </select>
      </label>

      <label className={label}>
        Visit type
        <select name="visitType" defaultValue="" className={field}>
          <option value="" disabled>Choose...</option>
          {VISIT_TYPES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </label>

      <label className={label}>
        Date
        <input name="visitDate" type="date" className={field} />
      </label>

      <button
        type="submit"
        disabled={pending}
        className="min-h-10 cursor-pointer rounded-md bg-ink px-4 text-sm font-semibold text-white disabled:opacity-50"
      >
        {pending ? "Scheduling..." : "Schedule visit"}
      </button>

      {state.error && <p role="alert" className="text-sm font-semibold text-critical">! {state.error}</p>}
      {state.success && <p className="text-sm font-semibold text-good">✓ {state.success}</p>}
    </form>
  );
}