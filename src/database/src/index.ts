import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema';

export interface DatabaseConfig extends PoolConfig {
  connectionString?: string;
}

export function createDatabase(config: DatabaseConfig = {}) {
  const { connectionString, ...poolConfig } = config;

  const resolvedConnectionString =
    connectionString ||
    process.env.DATABASE_URL ||
    'postgresql://postgres:your_password@localhost:5432/large_event_db';

  const pool = new Pool({
    ...poolConfig,
    connectionString: resolvedConnectionString,
  });

  const db = drizzle(pool, { schema });

  return { db, pool, schema };
}

const defaultInstance = createDatabase();

export const db = defaultInstance.db;
export const pool = defaultInstance.pool;
export { schema };
export type MacEngageDatabase = NodePgDatabase<typeof schema>;
