import { Suspense } from "react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import ChangePasswordForm from "./ChangePasswordForm";
import { PageHeader } from "../ui";
export const metadata = { title: "Change password" };

async function ChangePasswordContent() {
  // allowPasswordChange: this is the one page a "must change" user may open
  const user = await getCurrentUser({ allowPasswordChange: true });
  if (!user) {
    return (
      <p className="text-ink-2">
        Please <Link href="/login" className="text-link underline">log in</Link> first.
      </p>
    );
  }

  return (
    <div className="flex max-w-md flex-col gap-4">
      {user.must_change_password && (
        <p className="rounded-md border border-line border-l-4 border-l-warn-bar bg-card px-4 py-3 text-sm text-ink-2">
          <strong className="text-ink">Choose your own password to continue.</strong> Your admin gave you a
          temporary password, which only works once.
        </p>
      )}
      <ChangePasswordForm key={user.id} />
    </div>
  );
}

export default function ChangePasswordPage() {
  return (
    <main className="flex w-full flex-col gap-4 px-7 py-6">
      <PageHeader title="Change password" accent="Account" subtitle="Passwords are stored as one-way hashes" />
      <Suspense fallback={<p className="text-ink-2">Loading...</p>}>
        <ChangePasswordContent />
      </Suspense>
    </main>
  );
}