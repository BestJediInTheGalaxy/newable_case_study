import { randomUUID } from 'node:crypto';
import type { RequestHandler, Response } from 'express';
import { z } from 'zod';

export const USER_COOKIE = 'uid';
const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;
const UserId = z.uuid();

/**
 * Anonymous users: the first API request gets a random id in an httpOnly cookie, and the chats
 * belong to that id. The cookie is not signed: a UUID can't be guessed, and choosing your own
 * id only gives you an empty chat list. The expiry is renewed on every request.
 *
 * SameSite=Lax keeps the cookie off cross-site POST and DELETE requests (CSRF).
 */
export function anonymousUser({ secure }: { secure: boolean }): RequestHandler {
  return (req, res, next) => {
    const fromCookie = UserId.safeParse(readCookie(req.headers.cookie, USER_COOKIE));
    const userId = fromCookie.success ? fromCookie.data : randomUUID();
    res.cookie(USER_COOKIE, userId, { httpOnly: true, sameSite: 'lax', secure, maxAge: ONE_YEAR_MS, path: '/' });
    res.locals.userId = userId;
    next();
  };
}

/** The user set by `anonymousUser`, which must run before the route. */
export function currentUserId(res: Response): string {
  const userId: unknown = res.locals.userId;
  if (typeof userId !== 'string') throw new Error('currentUserId: the anonymousUser middleware did not run');
  return userId;
}

export function readCookie(header: string | undefined, name: string): string | undefined {
  for (const pair of header?.split(';') ?? []) {
    const separator = pair.indexOf('=');
    if (separator !== -1 && pair.slice(0, separator).trim() === name) return pair.slice(separator + 1).trim();
  }
  return undefined;
}
