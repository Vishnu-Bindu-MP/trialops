import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { logout } from "@/app/login/actions";

export default async function UserBar() {
  const user = await getCurrentUser();

  return (
    <nav className="bg-blue-700 text-white px-6 py-3 flex items-center gap-6">
      <Link href="/" className="font-bold">TrialOps</Link>
      <Link href="/dashboard">Dashboard</Link>
      <Link href="/sites">Sites</Link>
      <Link href="/patients">Patients</Link>
      <Link href="/tickets">Tickets</Link>
      <Link href="/assistant">AI Assistant</Link>
      <Link href="/analytics">Analytics Agent</Link>
      {user?.role === "admin" && <Link href="/audit">Audit log</Link>}
      {user?.role === "admin" && <Link href="/agents">AI Activity</Link>}
      <div className="ml-auto flex items-center gap-4">
        {user ? (
          <>
            <span className="text-sm">{user.name} · {user.role}</span>
            <form action={logout}>
              <button className="bg-white text-blue-700 px-3 py-1 rounded text-sm">Log out</button>
            </form>
          </>
        ) : (
          <Link href="/login" className="bg-white text-blue-700 px-3 py-1 rounded text-sm">
            Log in
          </Link>
        )}
      </div>
    </nav>
  );
}