import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { toCsv, csvResponse } from "@/lib/csv";

const SEVERITIES = ["all", "serious", "moderate", "mild"];

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Please log in.", { status: 401 });

  // Same rules as the Side effects page
  const siteFilter = user.role === "coordinator" ? user.site_id : null;
  const requested = new URL(request.url).searchParams.get("severity") ?? "all";
  const severity = SEVERITIES.includes(requested) ? requested : "all";

  const result = await pool.query(
    `SELECT ae.reported_on, sub.subject_code, s.hospital_name, ae.description, ae.severity
     FROM adverse_events ae
     JOIN subjects sub ON sub.id = ae.subject_id
     JOIN sites s ON s.id = sub.site_id
     WHERE ($1::int IS NULL OR sub.site_id = $1)
       AND ($2::text = 'all' OR ae.severity = $2::text)
     ORDER BY ae.reported_on DESC, ae.id DESC`,
    [siteFilter, severity]
  );

  // Descriptions are typed by people, so the CSV-injection guard in toCsv matters here
  const csv = toCsv(
    ["Reported", "Patient code", "Hospital", "What happened", "Severity"],
    result.rows.map((r) => [r.reported_on, r.subject_code, r.hospital_name, r.description, r.severity])
  );

  await logAudit({
    userId: user.id,
    tableName: "adverse_events",
    recordId: 0,
    action: "export",
    newValue: `Exported ${result.rows.length} side effects to CSV (severity: ${severity})`,
  });

  const today = new Date().toISOString().slice(0, 10);
  return csvResponse(`trialops-side-effects-${severity}-${today}.csv`, csv);
}