import type { Request, RequestHandler, Response } from 'express';

type Options = {
  /** Requests allowed per key within any window of `windowMs`. */
  limit: number;
  windowMs: number;
  key: (req: Request, res: Response) => string;
  now?: () => number;
};

/**
 * Sliding-window rate limit kept in memory: precise for one instance. With several Cloud Run
 * instances each one counts on its own, so the real limit is up to `limit` × instances.
 * A shared store (Redis, Postgres) would make it global.
 */
export function rateLimit({ limit, windowMs, key, now = Date.now }: Options): RequestHandler {
  const hits = new Map<string, number[]>();
  let lastSweep = now();

  return (req, res, next) => {
    const time = now();
    // Forget keys with no recent request, at most once per window.
    if (time - lastSweep >= windowMs) {
      for (const [k, times] of hits) if (time - times.at(-1)! >= windowMs) hits.delete(k);
      lastSweep = time;
    }

    const k = key(req, res);
    const recent = (hits.get(k) ?? []).filter((t) => time - t < windowMs);
    if (recent.length >= limit) {
      hits.set(k, recent);
      res.setHeader('Retry-After', String(Math.ceil((recent[0]! + windowMs - time) / 1000)));
      res.status(429).json({ error: 'Too many requests' });
      return;
    }
    recent.push(time);
    hits.set(k, recent);
    next();
  };
}
