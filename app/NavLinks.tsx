"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string; icon: string; badge?: number };
export type NavGroup = { title: string; items: NavItem[] };

export default function NavLinks({ groups }: { groups: NavGroup[] }) {
  const pathname = usePathname(); // e.g. "/dashboard"

  return (
    <div className="flex flex-col gap-5">
      {groups.map((group) => (
        <div key={group.title} className="flex flex-col gap-0.5">
          <span className="px-2.5 pb-1 text-[11px] font-semibold tracking-wider text-ink-3">
            {group.title}
          </span>

          {group.items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={
                  "flex min-h-[38px] items-center gap-2.5 rounded-md px-2.5 text-sm " +
                  (active
                    ? "bg-brand-soft font-bold text-brand shadow-[inset_3px_0_0_var(--color-brand)]"
                    : "text-ink-2 hover:bg-page hover:text-ink")
                }
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={item.icon} />
                </svg>
                <span className="flex-1">{item.label}</span>
                {item.badge ? (
                  <span className="rounded-full bg-critical-bar px-1.5 text-[11px] font-bold text-white">
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      ))}
    </div>
  );
}