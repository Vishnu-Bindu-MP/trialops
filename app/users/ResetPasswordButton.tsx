"use client";

import { useActionState, useEffect, useState } from "react";
import { resetPassword, type ResetState } from "./actions";
import TempPasswordBox from "./TempPasswordBox";

export default function ResetPasswordButton({ userId, name }: { userId: number; name: string }) {
  const [state, formAction, pending] = useActionState(resetPassword, {} as ResetState);
  const [confirming, setConfirming] = useState(false);

  // Close the "are you sure?" step once the reset has finished
  useEffect(() => {
    if (state.tempPassword || state.error) setConfirming(false);
  }, [state]);

  return (
    <div className="flex flex-col gap-2">
      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="cursor-pointer self-start rounded-md px-2 py-1 text-[13px] font-semibold text-link hover:bg-page"
        >
          Reset password
        </button>
      ) : (
        <form action={formAction} className="flex flex-wrap items-center gap-2 text-xs">
          <input type="hidden" name="userId" value={userId} />
          <span className="text-ink-2">Reset {name}&apos;s password? They&apos;ll be logged out everywhere.</span>
          <button
            type="submit"
            disabled={pending}
            className="cursor-pointer rounded-md bg-ink px-2.5 py-1 font-semibold text-white disabled:opacity-50"
          >
            {pending ? "Resetting..." : "Yes, reset"}
          </button>
          <button type="button" onClick={() => setConfirming(false)} className="cursor-pointer px-1 text-ink-3 hover:underline">
            Cancel
          </button>
        </form>
      )}

      {state.error && <p className="text-xs font-semibold text-critical">! {state.error}</p>}
      {state.tempPassword && <TempPasswordBox password={state.tempPassword} />}
    </div>
  );
}