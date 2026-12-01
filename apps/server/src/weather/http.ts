import { TtlCache } from './cache.js';

const TIMEOUT_MS = 8_000;

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`HTTP ${status}`);
  }
}

/** Fetches JSON; injectable so the weather service can be tested without network. */
export type FetchJson = (url: string, options: { ttlMs: number }) => Promise<unknown>;

// Promises are cached, so identical requests made at the same time share one HTTP call.
const cache = new TtlCache<Promise<unknown>>(500);

export const fetchJson: FetchJson = (url, { ttlMs }) => {
  const cached = cache.get(url);
  if (cached) return cached;

  const request = (async () => {
    const res = await fetch(url, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body: unknown = await res.json().catch(() => null);
    if (!res.ok) throw new HttpError(res.status, body);
    return body;
  })();

  cache.set(url, request, ttlMs);
  request.catch(() => cache.delete(url)); // never cache failures
  return request;
};
