import express from 'express';
import { config } from './config.js';
import { pool, runMigrations } from './db/client.js';
import { healthRouter } from './routes/health.js';
import { serveWeb } from './static.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

app.use('/api', healthRouter);
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

const servingWeb = serveWeb(app, config.WEB_DIST_DIR);

await runMigrations();

const server = app.listen(config.PORT, () => {
  console.log(
    `Server listening on http://localhost:${config.PORT}` +
      (servingWeb ? ' (serving web build)' : ' (API only)'),
  );
});

// Cloud Run sends SIGTERM before stopping an instance.
process.on('SIGTERM', () => {
  server.close(() => void pool.end());
});
