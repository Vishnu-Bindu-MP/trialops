import { pool } from "@/lib/db";

export async function logAudit(entry: {
  userId: number;
  tableName: string;
  recordId: number;
  action: "create" | "update" | "delete";
  oldValue?: string | null;
  newValue?: string | null;
}) {
  await pool.query(
    `INSERT INTO audit_log (user_id, table_name, record_id, action, old_value, new_value)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      entry.userId,
      entry.tableName,
      entry.recordId,
      entry.action,
      entry.oldValue ?? null,
      entry.newValue ?? null,
    ]
  );
}