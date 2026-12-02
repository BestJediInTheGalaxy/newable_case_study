import { ChatDetail, ChatList, HealthResponse, type ChatSummary } from '@app/shared';

export class HttpError extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
  }
}

export async function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const res = await fetch('/api/health', { signal });
  // A 503 still carries a valid body (database unreachable), so parse it either way.
  return HealthResponse.parse(await res.json());
}

export async function fetchChats(signal?: AbortSignal): Promise<ChatSummary[]> {
  const body = await getJson('/api/chats', ChatList, signal);
  return body.chats;
}

export function fetchChat(id: string, signal?: AbortSignal): Promise<ChatDetail> {
  return getJson(`/api/chats/${encodeURIComponent(id)}`, ChatDetail, signal);
}

export async function deleteChat(id: string): Promise<void> {
  const res = await fetch(`/api/chats/${encodeURIComponent(id)}`, { method: 'DELETE' });
  // 404: already gone (deleted from another tab), which is what was asked.
  if (!res.ok && res.status !== 404) throw new HttpError(res.status);
}

async function getJson<T>(url: string, schema: { parse: (data: unknown) => T }, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new HttpError(res.status);
  return schema.parse(await res.json());
}
