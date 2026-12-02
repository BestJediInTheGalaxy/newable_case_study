import type { CookieOptions, Request, Response } from 'express';
import { describe, expect, it } from 'vitest';
import { anonymousUser, currentUserId, readCookie } from './auth.js';

const UUID = '0f8fad5b-d9cb-469f-a165-70867728950e';

function run(cookieHeader: string | undefined, secure = false) {
  const cookies: Array<{ name: string; value: string; options: CookieOptions }> = [];
  const res = {
    locals: {} as Record<string, unknown>,
    cookie(name: string, value: string, options: CookieOptions) {
      cookies.push({ name, value, options });
      return this;
    },
  };
  let nextCalled = false;
  anonymousUser({ secure })({ headers: { cookie: cookieHeader } } as Request, res as unknown as Response, () => {
    nextCalled = true;
  });
  return { res: res as unknown as Response, cookies, nextCalled };
}

describe('anonymousUser', () => {
  it('keeps the id from a valid cookie and renews it for a year', () => {
    const { res, cookies, nextCalled } = run(`theme=dark; uid=${UUID}`);
    expect(nextCalled).toBe(true);
    expect(currentUserId(res)).toBe(UUID);
    expect(cookies).toEqual([
      {
        name: 'uid',
        value: UUID,
        options: { httpOnly: true, sameSite: 'lax', secure: false, maxAge: 365 * 24 * 3600 * 1000, path: '/' },
      },
    ]);
  });

  it('gives a new id when there is no cookie, or a forged one', () => {
    for (const header of [undefined, 'uid=', 'uid=local-user', `uid=${UUID}x`]) {
      const { res, cookies } = run(header);
      const id = currentUserId(res);
      expect(id).toMatch(/^[0-9a-f-]{36}$/);
      expect(id).not.toBe(UUID);
      expect(cookies[0]!.value).toBe(id);
    }
  });

  it('marks the cookie Secure in production', () => {
    expect(run(undefined, true).cookies[0]!.options.secure).toBe(true);
  });
});

describe('currentUserId', () => {
  it('fails loudly when the middleware did not run', () => {
    expect(() => currentUserId({ locals: {} } as Response)).toThrow(/anonymousUser/);
  });
});

describe('readCookie', () => {
  it('finds a cookie by exact name', () => {
    expect(readCookie('xuid=1; uid=2', 'uid')).toBe('2');
    expect(readCookie('uid=a=b', 'uid')).toBe('a=b');
    expect(readCookie('other=1', 'uid')).toBeUndefined();
    expect(readCookie(undefined, 'uid')).toBeUndefined();
  });
});
