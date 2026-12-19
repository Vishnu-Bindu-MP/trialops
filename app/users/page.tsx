import { Suspense } from "react";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import NewUserForm from "./NewUserForm";
import ResetPasswordButton from "./ResetPasswordButton";
import EditUserButton from "./EditUserButton";
import { setUserActive } from "./actions";
import { PageHeader, Pill, type Tone } from "../ui";
export const metadata = { title: "Users" };

const ROLE_TONE: Record<string, Tone> = { admin: "info", coordinator: "good", viewer: "neutral" };
const ORG_DOMAIN = "@trialops.demo"; // everyone's email should end with this

type UserRow = {
  id: number; name: string; email: string; role: string; site_id: number | null;
  hospital_name: string | null; active: boolean; must_change_password: boolean;
  locked: boolean; no_password: boolean;
};

function statusOf(u: UserRow): { tone: Tone; text: string } {
  if (!u.active) return { tone: "neutral", text: "– Deactivated" };
  if (u.no_password) return { tone: "warn", text: "▲ No password yet" };
  if (u.locked) return { tone: "warn", text: "▲ Locked (15 min)" };
  if (u.must_change_password) return { tone: "info", text: "Must set password" };
  return { tone: "good", text: "✓ Active" };
}

async function UsersContent() {
  const me = await getCurrentUser();
  if (!me || me.role !== "admin") {
    return (
      <p className="flex flex-wrap items-center gap-2 rounded-md border border-line border-l-4 border-l-neutral-bar bg-card px-4 py-3 text-sm text-ink-2">
        <Pill tone="neutral">Locked</Pill> Only admins can manage users.
      </p>
    );
  }

  const [usersResult, sitesResult] = await Promise.all([
    pool.query(
      `SELECT u.id, u.name, u.email, u.role, u.site_id, s.hospital_name, u.active, u.must_change_password,
              (u.locked_until IS NOT NULL AND u.locked_until > NOW()) AS locked,
              (u.password_hash IS NULL) AS no_password
       FROM users u
       LEFT JOIN sites s ON s.id = u.site_id
       ORDER BY u.active DESC,
                CASE u.role WHEN 'admin' THEN 0 WHEN 'coordinator' THEN 1 ELSE 2 END,
                u.name`
    ),
    pool.query(`SELECT id, hospital_name FROM sites ORDER BY hospital_name`),
  ]);
  const users = usersResult.rows as UserRow[];
  const sites = sitesResult.rows as { id: number; hospital_name: string }[];

  // Which hospitals have no ACTIVE coordinator?
  const staffed = new Set(users.filter((u) => u.active && u.role === "coordinator").map((u) => u.site_id));
  const unstaffed = sites.filter((s) => !staffed.has(s.id));
  const activeCount = users.filter((u) => u.active).length;

  return (
    <>
      <PageHeader
        title="Users"
        accent="Staff"
        subtitle={`${activeCount} active users · ${unstaffed.length === 0 ? "every hospital has a coordinator" : `${unstaffed.length} hospital${unstaffed.length === 1 ? "" : "s"} without a coordinator`}`}
      />

      {unstaffed.length > 0 && (
        <p className="rounded-md border border-line border-l-4 border-l-warn-bar bg-card px-4 py-3 text-sm text-ink-2">
          <strong className="text-warn">▲ No coordinator:</strong>{" "}
          {unstaffed.map((s) => s.hospital_name).join(", ")}. Add one with the form on the right.
        </p>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <section className="overflow-x-auto rounded-md border border-line bg-card lg:col-span-2">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold uppercase tracking-wide text-ink-3">
                {["Name", "Role", "Hospital", "Status", "Actions"].map((h) => (
                  <th key={h} className="sticky top-0 bg-page px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const status = statusOf(u);
                const isMe = u.id === me.id;
                const firstName = u.name.split(" (")[0];
                const oddEmail = !u.email.endsWith(ORG_DOMAIN);
                return (
                  <tr key={u.id} className="border-t border-line align-top">
                    <td className={`px-4 py-3 ${u.active ? "" : "opacity-60"}`}>
                      <div className="font-semibold">{firstName}{isMe && <span className="text-ink-3"> (you)</span>}</div>
                      <div className="font-mono text-xs text-ink-2">{u.email}</div>
                      {oddEmail && <div className="mt-1"><Pill tone="warn">▲ check email: not {ORG_DOMAIN}</Pill></div>}
                    </td>
                    <td className="px-4 py-3"><Pill tone={ROLE_TONE[u.role] ?? "neutral"}>{u.role}</Pill></td>
                    <td className="px-4 py-3 text-ink-2">{u.hospital_name ?? "—"}</td>
                    <td className="px-4 py-3"><Pill tone={status.tone}>{status.text}</Pill></td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1">
                        <EditUserButton
                          user={{ id: u.id, name: u.name, email: u.email, role: u.role, site_id: u.site_id }}
                          sites={sites}
                          isMe={isMe}
                        />
                        {isMe ? (
                          <span className="px-2 text-xs text-ink-3">Use “Change password” for yourself</span>
                        ) : (
                          <>
                            {u.active && <ResetPasswordButton userId={u.id} name={firstName} />}
                            <form action={setUserActive}>
                              <input type="hidden" name="userId" value={u.id} />
                              <input type="hidden" name="active" value={u.active ? "false" : "true"} />
                              <button
                                className={`cursor-pointer rounded-md px-2 py-1 text-[13px] font-semibold hover:bg-page ${
                                  u.active ? "text-critical" : "text-good"
                                }`}
                              >
                                {u.active ? "Deactivate" : "Reactivate"}
                              </button>
                            </form>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <aside className="lg:sticky lg:top-6">
          <NewUserForm key={me.id} sites={sites} />
        </aside>
      </div>
    </>
  );
}

export default function UsersPage() {
  return (
    <main className="flex w-full flex-col gap-4 px-7 py-6">
      <Suspense fallback={<p className="text-ink-2">Loading users...</p>}>
        <UsersContent />
      </Suspense>
    </main>
  );
}