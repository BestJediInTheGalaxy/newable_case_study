import { setTimeout as sleep } from 'node:timers/promises';
import { TtlCache } from './cache.js';

const TIMEOUT_MS = 8_000;
/** Open-Meteo sometimes answers 503 "The service is overloaded" for a moment. */
const RETRY_DELAY_MS = 500;

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`HTTP ${status}`);
  }
}

export type FetchJson = (url: string, options: { ttlMs: number }) => Promise<unknown>;

export function createFetchJson(fetchImpl: typeof fetch = fetch, retryDelayMs = RETRY_DELAY_MS): FetchJson {
  const cache = new TtlCache<Promise<unknown>>(500);

  async function get(url: string): Promise<unknown> {
    const res = await fetchImpl(url, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body: unknown = await res.json().catch(() => null);
    if (!res.ok) throw new HttpError(res.status, body);
    return body;
  }

  return (url, { ttlMs }) => {
    const cached = cache.get(url);
    if (cached) return cached;

    const request = get(url).catch(async (error: unknown) => {
      if (!(error instanceof HttpError && (error.status === 429 || error.status >= 500))) throw error;
      await sleep(retryDelayMs);
      return get(url);
    });

    cache.set(url, request, ttlMs);
    request.catch(() => cache.delete(url));
    return request;
  };
}

export const fetchJson = createFetchJson();
