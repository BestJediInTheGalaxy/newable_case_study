import compression from 'compression';
import express, { type ErrorRequestHandler } from 'express';
import { anonymousUser } from './auth.js';
import { config } from './config.js';
import { pool, runMigrations } from './db/client.js';
import { chatRouter } from './routes/chat.js';
import { chatsRouter } from './routes/chats.js';
import { healthRouter } from './routes/health.js';
import { serveWeb } from './static.js';

const app = express();
app.disable('x-powered-by');

app.use(
  compression({
    filter: (req, res) =>
      !String(res.getHeader('Content-Type') ?? '').startsWith('text/event-stream') && compression.filter(req, res),
  }),
);
// Request bodies are one chat message at most (2,000 characters); anything bigger is refused with a 413.
app.use(express.json({ limit: '32kb' }));

app.use('/api', healthRouter);
app.use('/api', anonymousUser({ secure: config.NODE_ENV === 'production' }));
app.use('/api', chatRouter);
app.use('/api', chatsRouter);
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' });
});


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


process.on('SIGTERM', () => {
  server.close(() => void pool.end());
});
