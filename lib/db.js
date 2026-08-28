import { Pool } from "pg";

// Singleton pool so we don't open a new connection per request in dev
// (Next.js hot-reloads modules, so stash it on globalThis).
let pool = globalThis.__mementoPgPool;

if (!pool) {
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
    max: 5,
  });
  globalThis.__mementoPgPool = pool;
}

export async function query(text, params) {
  return pool.query(text, params);
}

export async function ensureSchema() {
  await query(`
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
}
