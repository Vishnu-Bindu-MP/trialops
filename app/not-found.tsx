import Link from "next/link";

// Shown for any address that doesn't exist, e.g. /patients/99999 or /abc
export default function NotFound() {
  return (
    <main className="flex min-h-[80vh] flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="font-mono text-sm tracking-[0.12em] text-ink-3">ERROR 404</span>
      <h1 className="text-5xl font-semibold" style={{ fontFamily: "var(--font-playfair)" }}>
        Page <span className="italic text-brand">not found</span>
      </h1>
      <p className="max-w-md text-ink-2">
        This page doesn&apos;t exist, or you don&apos;t have access to it. Check the address, or go back to your
        dashboard.
      </p>
      <Link
        href="/dashboard"
        className="mt-2 rounded-md bg-ink px-5 py-3 text-sm font-semibold text-white hover:opacity-90"
      >
        Back to dashboard →
      </Link>
    </main>
  );
}