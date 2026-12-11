import { Suspense } from "react";
import { neon } from "@neondatabase/serverless";

async function DbTime() {
  const sql = neon(process.env.DATABASE_URL_POOLED!);
  const rows = await sql`SELECT NOW() AS time`;
  return (
    <p className="text-green-700 text-lg">
      ✅ Connected! Database time: {String(rows[0].time)}
    </p>
  );
}

export default function DbTestPage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4">
      <h1 className="text-3xl font-bold">Database Test</h1>
      <Suspense fallback={<p>Connecting...</p>}>
        <DbTime />
      </Suspense>
    </main>
  );
}