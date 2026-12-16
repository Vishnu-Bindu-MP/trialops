import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { toCsv, csvResponse } from "@/lib/csv";

const FILTERS = ["all", "screening", "enrolled", "withdrawn", "serious", "missed"];
const WORST: Record<number, string> = { 3: "serious", 2: "moderate", 1: "mild" };

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Please log in.", { status: 401 });

  // Same rules as the Patients page
  const siteFilter = user.role === "coordinator" ? user.site_id : null;
  const requested = new URL(request.url).searchParams.get("filter") ?? "all";
  const filter = FILTERS.includes(requested) ? requested : "all";

  const result = await pool.query(
    `WITH p AS (
       SELECT sub.id, sub.subject_code, sub.age, sub.gender, sub.status, sub.enrolled_at, s.hospital_name,
              (SELECT COUNT(*) FROM visits v
                WHERE v.subject_id = sub.id AND v.status = 'missed')::int AS missed,
              (SELECT MAX(CASE ae.severity WHEN 'serious' THEN 3 WHEN 'moderate' THEN 2 ELSE 1 END)
                 FROM adverse_events ae WHERE ae.subject_id = sub.id) AS worst_ae
       FROM subjects sub
       JOIN sites s ON s.id = sub.site_id
       WHERE ($1::int IS NULL OR sub.site_id = $1)
     )
     SELECT * FROM p
     WHERE ($2::text = 'all'
        OR ($2::text = 'serious' AND worst_ae = 3)
        OR ($2::text = 'missed' AND missed > 0)
        OR status = $2::text)
     ORDER BY subject_code`,
    [siteFilter, filter]
  );

  const csv = toCsv(
    ["Patient code", "Hospital", "Age", "Gender", "Status", "In trial since", "Worst side effect", "Missed visits"],
    result.rows.map((r) => [
      r.subject_code, r.hospital_name, r.age, r.gender, r.status, r.enrolled_at,
      r.worst_ae ? WORST[r.worst_ae] : "", r.missed,
    ])
  );

  // Clinical data leaving the system is always recorded
  await logAudit({
    userId: user.id,
    tableName: "subjects",
    recordId: 0,
    action: "export",
    newValue: `Exported ${result.rows.length} patients to CSV (filter: ${filter})`,
  });

  const today = new Date().toISOString().slice(0, 10);
  return csvResponse(`trialops-patients-${filter}-${today}.csv`, csv);
}