"use client";

import { useState } from "react";

// Phone: a top bar with ☰ that slides the menu in from the left.
// Laptop (lg and wider): the normal sticky sidebar, always visible.
export default function SidebarFrame({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Phone top bar (hidden on laptops) */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-card px-3 lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-md text-ink hover:bg-page"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h6" />
          <path d="M14 3v6l2.2 4" />
          <path d="M18 15v6M15 18h6" className="text-brand" stroke="currentColor" />
        </svg>
        <span className="text-[16px] font-bold">TrialOps</span>
      </header>

      {/* Dark background behind the open menu; tap it to close */}
      {open && (
        <div
          aria-hidden="true"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-40 bg-black/35 lg:hidden"
        />
      )}

      {/* The menu itself */}
      <nav
        aria-label="Main"
        onClick={(e) => {
          // Close after tapping a page link (phone)
          if ((e.target as HTMLElement).closest("a")) setOpen(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
        className={
          "fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col gap-5 overflow-y-auto border-r border-line bg-card px-3 py-5 transition-transform duration-200 " +
          (open ? "translate-x-0 shadow-xl" : "-translate-x-full") +
          " lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-[232px] lg:shrink-0 lg:translate-x-0 lg:shadow-none"
        }
      >
        {/* Close button (phone only) */}
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close menu"
          className="absolute right-2 top-3 flex h-10 w-10 cursor-pointer items-center justify-center rounded-md text-ink-2 hover:bg-page lg:hidden"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        {children}
      </nav>
    </>
  );
}