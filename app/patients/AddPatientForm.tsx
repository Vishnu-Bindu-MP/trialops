"use client";

import { useActionState } from "react";
import { addPatient, type FormState } from "./actions";

type Site = { id: number; hospital_name: string };

export default function AddPatientForm({ sites }: { sites: Site[] }) {
  const [state, formAction, pending] = useActionState(addPatient, {} as FormState);

  return (
    <form
      action={formAction}
      className="bg-white shadow rounded p-6 flex flex-wrap gap-4 items-end text-slate-800 w-full max-w-4xl"
    >
      <label className="flex flex-col text-sm">
        Hospital
        <select name="siteId" defaultValue="" className="border rounded p-2 mt-1">
          <option value="" disabled>Choose...</option>
          {sites.map((s) => (
            <option key={s.id} value={s.id}>{s.hospital_name}</option>
          ))}
        </select>
      </label>

      <label className="flex flex-col text-sm">
        Age
        <input name="age" type="number" className="border rounded p-2 mt-1 w-24" />
      </label>

      <label className="flex flex-col text-sm">
        Gender
        <select name="gender" defaultValue="" className="border rounded p-2 mt-1">
          <option value="" disabled>Choose...</option>
          <option value="M">M</option>
          <option value="F">F</option>
        </select>
      </label>

      <button
        type="submit"
        disabled={pending}
        className="bg-blue-700 text-white px-4 py-2 rounded disabled:opacity-50"
      >
        {pending ? "Adding..." : "Add patient"}
      </button>

      {state.error && <p className="w-full text-red-600">{state.error}</p>}
      {state.success && <p className="w-full text-green-700">{state.success}</p>}
    </form>
  );
}