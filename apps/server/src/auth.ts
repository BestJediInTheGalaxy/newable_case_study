import type { Request } from 'express';

/** Until anonymous cookie users exist, every request belongs to the same local user. */
export function currentUserId(_req: Request): string {
  return 'local-user';
}
