// One-time setup: creates the `memories` table in Supabase Postgres.
//
//   node --env-file=.env.local scripts/setupDb.js
//
import { Pool } from "pg";

async function main() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });

  await pool.query(`
    create table if not exists memories (
      id uuid primary key,
      title text,
      description text,
      note text,
      event_name text,
      location text,
      latitude double precision,
      longitude double precision,
      captured_at timestamptz,
      image_data text,
      hedera_token_id text,
      hedera_serial text,
      hedera_tx_id text,
      created_at timestamptz default now()
    );
  `);

  console.log("Table `memories` is ready ✔");
  await pool.end();
}

main().catch((err) => {
  console.error("Failed to set up table:", err);
  process.exit(1);
});
