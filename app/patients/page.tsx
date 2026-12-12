import { Suspense } from "react";
import Link from "next/link";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import AddPatientForm from "./AddPatientForm";
import { updatePatientStatus } from "./actions";

const statusColors: Record<string, string> = {
  enrolled: "bg-green-100 text-green-700",
  screening: "bg-yellow-100 text-yellow-800",
  withdrawn: "bg-slate-200 text-slate-600",
};

async function PatientsContent() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <p className="text-slate-700">
        Please{" "}
        <Link href="/login" className="text-blue-700 underline">log in</Link>{" "}
        to view patients.
      </p>
    );
  }

  const isCoordinator = user.role === "coordinator";
  const canEdit = user.role !== "viewer";

  if (isCoordinator && !user.site_id) {
    return (
      <p className="bg-red-50 border border-red-200 text-red-700 rounded p-3 w-full max-w-4xl">
        ⚠️ Your account has no hospital assigned. Please contact an admin.
      </p>
    );
  }

  const siteFilter = isCoordinator ? user.site_id : null;

  const sites = await pool.query(
    `SELECT id, hospital_name FROM sites
     WHERE ($1::int IS NULL OR id = $1)
     ORDER BY hospital_name`,
    [siteFilter]
  );

  const patients = await pool.query(
    `SELECT sub.id, sub.subject_code, sub.age, sub.gender, sub.status, s.hospital_name
     FROM subjects sub
     JOIN sites s ON s.id = sub.site_id
     WHERE ($1::int IS NULL OR sub.site_id = $1)
     ORDER BY sub.subject_code DESC`,
    [siteFilter]
  );

  return (
    <>
      {isCoordinator && (
        <p className="bg-blue-50 border border-blue-200 text-blue-800 rounded p-3 w-full max-w-4xl">
          🏥 Showing patients from <strong>{sites.rows[0]?.hospital_name}</strong> only.
        </p>
      )}

      {canEdit ? (
        <AddPatientForm sites={sites.rows} />
      ) : (
        <p className="bg-yellow-50 border border-yellow-200 text-yellow-800 rounded p-3 w-full max-w-4xl">
          👁 You have <strong>view-only</strong> access.
        </p>
      )}

      <p className="text-slate-600">Total patients: {patients.rows.length}</p>

      <table className="w-full max-w-4xl border-collapse bg-white shadow rounded text-slate-800">
        <thead>
          <tr className="bg-blue-700 text-white text-left">
            <th className="p-3">Code</th>
            <th className="p-3">Hospital</th>
            <th className="p-3">Age</th>
            <th className="p-3">Gender</th>
            <th className="p-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {patients.rows.map((p) => (
            <tr key={p.id} className="border-b">
              <td className="p-3 font-medium">{p.subject_code}</td>
              <td className="p-3">{p.hospital_name}</td>
              <td className="p-3">{p.age}</td>
              <td className="p-3">{p.gender}</td>
              <td className="p-3">
                {canEdit ? (
                  <form key={p.status} action={updatePatientStatus} className="flex items-center gap-2">
                    <input type="hidden" name="patientId" value={p.id} />
                    <select
                      name="status"
                      defaultValue={p.status}
                      className={`rounded px-2 py-1 text-sm ${statusColors[p.status]}`}
                    >
                      <option value="screening">screening</option>
                      <option value="enrolled">enrolled</option>
                      <option value="withdrawn">withdrawn</option>
                    </select>
                    <button className="text-sm text-blue-700 underline">Save</button>
                  </form>
                ) : (
                  <span className={`px-2 py-1 rounded text-sm ${statusColors[p.status]}`}>
                    {p.status}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export default function PatientsPage() {
  return (
    <main className="min-h-screen bg-slate-50 p-8 flex flex-col items-center gap-6">
      <h1 className="text-3xl font-bold text-blue-700">Patients</h1>
      <Suspense fallback={<p className="text-slate-600">Loading patients...</p>}>
        <PatientsContent />
      </Suspense>
    </main>
  );
}