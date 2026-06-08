import pg from 'pg';

const { Pool } = pg;

const connectionString =
  process.env.DATABASE_URL || 'postgresql://postgres:your_password@localhost:5432/large_event_db';

export const pool = new Pool({ connectionString, max: 10 });

export async function query(text, params = []) {
  return pool.query(text, params);
}
