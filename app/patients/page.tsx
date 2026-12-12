import { Suspense } from "react";
import Link from "next/link";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import AddPatientForm from "./AddPatientForm";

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

  const sites = await pool.query("SELECT id, hospital_name FROM sites ORDER BY hospital_name");
  const patients = await pool.query(`
    SELECT sub.id, sub.subject_code, sub.age, sub.gender, sub.status, s.hospital_name
    FROM subjects sub
    JOIN sites s ON s.id = sub.site_id
    ORDER BY sub.subject_code DESC
  `);

  return (
    <>
      {user.role === "viewer" ? (
        <p className="bg-yellow-50 border border-yellow-200 text-yellow-800 rounded p-3 w-full max-w-4xl">
          👁 You have <strong>view-only</strong> access.
        </p>
      ) : (
        <AddPatientForm sites={sites.rows} />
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
                <span className={`px-2 py-1 rounded text-sm ${statusColors[p.status]}`}>
                  {p.status}
                </span>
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