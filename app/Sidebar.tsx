import { getCurrentUser } from "@/lib/auth";
import { pool } from "@/lib/db";
import { logout } from "./login/actions";
import NavLinks, { type NavGroup } from "./NavLinks";

// Icon shapes (simple line drawings)
const ICONS = {
  dashboard: "M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z",
  sites: "M3 21h18M5 21V7l7-4 7 4v14M9 10h1M14 10h1M9 14h1M14 14h1",
  patients: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
  sideEffects: "M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01",
  tickets: "M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4zM13 5v14",
  assistant: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  analytics: "M3 3v18h18M7 15l4-4 3 3 5-6",
  audit: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5",
  activity: "M22 12h-4l-3 9L9 3l-3 9H2",
};

export default async function Sidebar() {
  const user = await getCurrentUser();
  if (!user) return null; // not logged in (login page): no sidebar

  // Badge on Tickets: admin sees all unresolved, others only their own
  const ticketResult =
    user.role === "admin"
      ? await pool.query(`SELECT COUNT(*)::int AS n FROM tickets WHERE status <> 'resolved'`)
      : await pool.query(
          `SELECT COUNT(*)::int AS n FROM tickets WHERE status <> 'resolved' AND raised_by = $1`,
          [user.id]
        );
  const openTickets: number = ticketResult.rows[0].n;

  // Menu changes by role (same rules as the pages themselves)
  const groups: NavGroup[] = [
    {
      title: "TRIAL",
      items: [
        { href: "/dashboard", label: "Dashboard", icon: ICONS.dashboard },
        { href: "/sites", label: "Sites", icon: ICONS.sites },
        { href: "/patients", label: "Patients", icon: ICONS.patients },
        { href: "/side-effects", label: "Side effects", icon: ICONS.sideEffects },
        { href: "/tickets", label: "Tickets", icon: ICONS.tickets, badge: openTickets },
      ],
    },
    {
      title: "AI AGENTS",
      items: [
        { href: "/assistant", label: "AI Assistant", icon: ICONS.assistant },
        // Coordinators can't use Analytics (it sees all hospitals)
        ...(user.role !== "coordinator"
          ? [{ href: "/analytics", label: "Analytics Agent", icon: ICONS.analytics }]
          : []),
      ],
    },
  ];
  if (user.role === "admin") {
    groups.push({
      title: "ADMIN",
      items: [
        { href: "/audit", label: "Audit log", icon: ICONS.audit },
        { href: "/agents", label: "AI Activity", icon: ICONS.activity },
      ],
    });
  }

  const firstName = user.name.split(" (")[0]; // "Asha (Admin)" -> "Asha"
  const roleLabel = user.role.charAt(0).toUpperCase() + user.role.slice(1);

  return (
    <nav
      aria-label="Main"
      className="sticky top-0 flex h-screen w-[232px] shrink-0 flex-col gap-5 border-r border-line bg-card px-3 py-5"
    >
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-2">
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h6" />
          <path d="M14 3v6l2.2 4" />
          <path d="M18 15v6M15 18h6" className="text-brand" stroke="currentColor" />
        </svg>
        <span className="flex flex-col">
          <span className="text-[17px] font-bold">TrialOps</span>
          <span className="text-[11px] text-ink-3">Clinical Trial Management</span>
        </span>
      </div>

      <NavLinks groups={groups} />

      {/* User + log out */}
      <div className="mt-auto flex items-center gap-2.5 border-t border-line px-2 pt-3.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand">
          {firstName.charAt(0)}
        </span>
        <span className="flex flex-1 flex-col">
          <span className="text-sm font-semibold">{firstName}</span>
          <span className="text-xs text-ink-3">{roleLabel}</span>
        </span>
        <form action={logout}>
          <button type="submit" className="cursor-pointer py-2 text-[13px] text-link hover:underline">
            Log out
          </button>
        </form>
      </div>
    </nav>
  );
}