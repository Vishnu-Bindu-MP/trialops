// Reads the demo passwords from .env.local, hashes them with bcrypt,
// and saves ONLY the hashes in the database. Passwords never appear in code.
import { config } from "dotenv";
import { Pool } from "pg";
import bcrypt from "bcryptjs";

config({ path: ".env.local" });

const ACCOUNTS = [
  { email: "asha123@trialops.demo", envName: "DEMO_PASSWORD_ASHA" },
  { email: "ravi123@trialops.demo", envName: "DEMO_PASSWORD_RAVI" },
  { email: "meera123@trialops.demo", envName: "DEMO_PASSWORD_MEERA" },
  { email: "vikram123@trialops.demo", envName: "DEMO_PASSWORD_VIKRAM" },
];

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    for (const account of ACCOUNTS) {
      const password = process.env[account.envName];
      if (!password || password.length < 10) {
        console.error(`✗ ${account.envName} is missing or shorter than 10 characters. Skipped ${account.email}.`);
        continue;
      }
      // 12 = "cost": how slow the hash is. Slow on purpose, so guessing is slow too.
      const hash = await bcrypt.hash(password, 12);
      const result = await pool.query(
         `UPDATE users SET password_hash = $1, failed_logins = 0, locked_until = NULL,
         must_change_password = false, session_version = session_version + 1 WHERE email = $2`,
        [hash, account.email]
      );
      console.log(
        result.rowCount
          ? `✓ Password set for ${account.email}`
          : `✗ No user with email ${account.email} (did you run the email UPDATE in Neon?)`
      );
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});