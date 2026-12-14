"use client";

import { useActionState, useState } from "react";
import { createUser, type NewUserState } from "./actions";
import TempPasswordBox from "./TempPasswordBox";

type Site = { id: number; hospital_name: string };

const field = "mt-1 min-h-10 rounded-md border border-line bg-card px-3 text-sm text-ink";
const label = "flex flex-col text-[13px] font-medium text-ink-2";

export default function NewUserForm({ sites }: { sites: Site[] }) {
  const [state, formAction, pending] = useActionState(createUser, {} as NewUserState);
  const [role, setRole] = useState("coordinator");

  return (
    <form action={formAction} className="flex flex-col gap-3 rounded-md border border-line bg-card px-5 py-4">
      <div className="flex flex-col gap-0.5">
        <h2 className="font-serif text-xl font-semibold">Add a user</h2>
        <span className="text-xs text-ink-3">They get a temporary password and choose their own at first login.</span>
      </div>

      <label className={label}>
        Full name
        <input name="name" placeholder="Enter Name here" className={field} />
      </label>

      <label className={label}>
        Email
        <input name="email" type="email" placeholder="name123@trialops.demo" className={field} />
      </label>

      <label className={label}>
        Role
        <select name="role" value={role} onChange={(e) => setRole(e.target.value)} className={field}>
          <option value="coordinator">Coordinator (one hospital)</option>
          <option value="viewer">Viewer (read-only)</option>
          <option value="admin">Admin (everything)</option>
        </select>
      </label>

      {role === "coordinator" && (
        <label className={label}>
          Hospital
          <select name="siteId" defaultValue="" className={field}>
            <option value="" disabled>Choose...</option>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>{s.hospital_name}</option>
            ))}
          </select>
        </label>
      )}

      <button
        type="submit"
        disabled={pending}
        className="min-h-10 cursor-pointer rounded-md bg-ink px-4 text-sm font-semibold text-white disabled:opacity-50"
      >
        {pending ? "Adding..." : "Add user"}
      </button>

      {state.error && <p role="alert" className="text-sm font-semibold text-critical">! {state.error}</p>}
      {state.success && state.tempPassword && (
        <>
          <p className="text-sm font-semibold text-good">✓ {state.success}</p>
          <TempPasswordBox email={state.email} password={state.tempPassword} />
        </>
      )}
    </form>
  );
}