import { Suspense } from "react";
import { pool } from "@/lib/db";
import { loginAs } from "./actions";

async function UserChoices() {
  const users = await pool.query(`
    SELECT u.id, u.name, u.role, s.hospital_name
    FROM users u
    LEFT JOIN sites s ON s.id = u.site_id
    ORDER BY u.id
  `);

  return (
    <div className="grid gap-4 w-full max-w-md">
      {users.rows.map((u) => (
        <form key={u.id} action={loginAs}>
          <input type="hidden" name="userId" value={u.id} />
          <button className="w-full bg-white shadow rounded p-4 text-left text-slate-800 hover:bg-blue-50">
            <p className="font-semibold">{u.name}</p>
            <p className="text-sm text-slate-500">
              {u.role}
              {u.hospital_name ? ` · ${u.hospital_name}` : ""}
            </p>
          </button>
        </form>
      ))}
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="min-h-screen bg-slate-50 p-8 flex flex-col items-center gap-6">
      <h1 className="text-3xl font-bold text-blue-700">Demo Login</h1>
      <p className="text-slate-600">Choose a user to see the app as that role.</p>
      <Suspense fallback={<p className="text-slate-600">Loading users...</p>}>
        <UserChoices />
      </Suspense>
    </main>
  );
}