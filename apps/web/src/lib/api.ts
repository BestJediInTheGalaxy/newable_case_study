import { HealthResponse } from '@app/shared';

export async function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const res = await fetch('/api/health', { signal });
  // A 503 still carries a valid body (database unreachable), so parse it either way.
  return HealthResponse.parse(await res.json());
}
