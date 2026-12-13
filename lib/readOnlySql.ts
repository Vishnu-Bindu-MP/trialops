import { pool } from "@/lib/db";

// Words that could change or damage data: always blocked
const FORBIDDEN =
  /\b(insert|update|delete|drop|alter|create|truncate|grant|revoke|copy|vacuum|merge|call)\b/i;

export async function runReadOnlySql(query: string) {
  const sql = query.trim().replace(/;\s*$/, "");

  // Layer 1: must be a SELECT (or WITH ... SELECT) query
  if (!/^(select|with)\b/i.test(sql)) {
    return { error: "Only SELECT queries are allowed." };
  }

  // Layer 2: only one query at a time (no sneaky "SELECT ...; DROP TABLE ...")
  if (sql.includes(";")) {
    return { error: "Only one query at a time is allowed." };
  }

  // Layer 3: block dangerous keywords
  if (FORBIDDEN.test(sql)) {
    return { error: "This query contains a blocked keyword." };
  }

  const client = await pool.connect();
  try {
    // Layer 4: the DATABASE itself refuses any write inside a read-only transaction
    await client.query("BEGIN READ ONLY");
    // Layer 5: stop slow queries after 5 seconds
    await client.query("SET LOCAL statement_timeout = '5s'");

    const result = await client.query(sql);
    await client.query("COMMIT");

    // Only send back up to 50 rows
    return { rowCount: result.rowCount, rows: result.rows.slice(0, 50) };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    return { error: err instanceof Error ? err.message : "Query failed." };
  } finally {
    client.release();
  }
}