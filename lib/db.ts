import { Pool, types } from "pg";

// Our timestamp columns are stored in UTC without a time zone.
// Tell the pg library to read them as UTC, so times show correctly in India.
types.setTypeParser(1114, (value) => new Date(value + "Z"));

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL_POOLED,
});