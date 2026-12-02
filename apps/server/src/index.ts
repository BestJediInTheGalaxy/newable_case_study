import express, { type ErrorRequestHandler } from 'express';
import { config } from './config.js';
import { pool, runMigrations } from './db/client.js';
import { chatRouter } from './routes/chat.js';
import { healthRouter } from './routes/health.js';
import { serveWeb } from './static.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

app.use('/api', healthRouter);
app.use('/api', chatRouter);
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// JSON errors for the API (Express's default handler answers in HTML).
const apiErrorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  const status = typeof error?.status === 'number' && error.status < 500 ? error.status : 500;
  if (status === 500) console.error('[api] unhandled error:', error);
  res.status(status).json({ error: status === 500 ? 'Internal server error' : 'Bad request' });
};
app.use('/api', apiErrorHandler);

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
