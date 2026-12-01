import { Router } from 'express';
import { sql } from 'drizzle-orm';
import type { HealthResponse } from '@app/shared';
import { db } from '../db/client.js';

export const healthRouter = Router();

healthRouter.get('/health', async (_req, res) => {
  let database: HealthResponse['database'] = 'ok';
  try {
    await db.execute(sql`select 1`);
  } catch {
    database = 'unreachable';
  }

  const body: HealthResponse = {
    status: database === 'ok' ? 'ok' : 'degraded',
    database,
    time: new Date().toISOString(),
  };
  res.status(database === 'ok' ? 200 : 503).json(body);
});
