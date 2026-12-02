import path from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { config } from '../config.js';
import * as schema from './schema.js';

export const pool = new Pool({ connectionString: config.DATABASE_URL, max: 10 });
export const db = drizzle(pool, { schema });

/** Any constant shared by every instance of this app. */
const MIGRATION_LOCK_KEY = 4_082_617;

/**
 * Applies pending migrations at startup. Cloud Run can start several instances at once and
 * Drizzle's migrator takes no lock, so a Postgres advisory lock makes them take turns: the
 * first one migrates, the others then find nothing to do. The lock belongs to the database
 * session, so it needs a direct connection (not a transaction-mode pooler such as PgBouncer).
 */
export async function runMigrations() {
  const client = await pool.connect();
  try {
    await client.query('select pg_advisory_lock($1)', [MIGRATION_LOCK_KEY]);
    await migrate(drizzle(client), { migrationsFolder: path.resolve(import.meta.dirname, '../../drizzle') });
  } finally {
    await client.query('select pg_advisory_unlock($1)', [MIGRATION_LOCK_KEY]).catch(() => {});
    client.release();
  }
}
