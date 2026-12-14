"use client";

import { useActionState, useEffect, useState } from "react";
import { updateUser, type EditUserState } from "./actions";

type Site = { id: number; hospital_name: string };
type EditableUser = { id: number; name: string; email: string; role: string; site_id: number | null };

const field = "mt-1 min-h-9 rounded-md border border-line bg-card px-2.5 text-sm text-ink";
const label = "flex flex-col text-xs font-medium text-ink-2";

export default function EditUserButton({ user, sites, isMe }: { user: EditableUser; sites: Site[]; isMe: boolean }) {
  const [state, formAction, pending] = useActionState(updateUser, {} as EditUserState);
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState(user.role);

  // Close the form after a successful save
  useEffect(() => {
    if (state.success) setOpen(false);
  }, [state]);

  return (
    <div className="flex flex-col gap-2">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="cursor-pointer self-start rounded-md px-2 py-1 text-[13px] font-semibold text-link hover:bg-page"
        >
          Edit
        </button>
      ) : (
        <form action={formAction} className="flex flex-col gap-2 rounded-md border border-line bg-page p-3">
          <input type="hidden" name="userId" value={user.id} />

          <label className={label}>
            Full name
            <input name="name" defaultValue={user.name.split(" (")[0]} className={field} />
          </label>
          <label className={label}>
            Email
            <input name="email" type="email" defaultValue={user.email} className={field} />
          </label>

          {isMe ? (
            // You can't change your own role
            <input type="hidden" name="role" value={user.role} />
          ) : (
            <label className={label}>
              Role
              <select name="role" value={role} onChange={(e) => setRole(e.target.value)} className={field}>
                <option value="coordinator">Coordinator</option>
                <option value="viewer">Viewer</option>
                <option value="admin">Admin</option>
              </select>
            </label>
          )}

          {role === "coordinator" && (
            <label className={label}>
              Hospital
              <select name="siteId" defaultValue={user.site_id ?? ""} className={field}>
                <option value="" disabled>Choose...</option>
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>{s.hospital_name}</option>
                ))}
              </select>
            </label>
          )}

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={pending}
              className="cursor-pointer rounded-md bg-ink px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              {pending ? "Saving..." : "Save"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="cursor-pointer px-1 text-xs text-ink-3 hover:underline">
              Cancel
            </button>
          </div>
          <p className="text-[11px] text-ink-3">Changing role or hospital logs them out everywhere.</p>
        </form>
      )}

      {state.error && <p className="text-xs font-semibold text-critical">! {state.error}</p>}
      {state.success && !open && <p className="text-xs font-semibold text-good">✓ {state.success}</p>}
    </div>
  );
}