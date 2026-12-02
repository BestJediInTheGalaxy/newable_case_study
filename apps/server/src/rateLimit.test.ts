import type { Request, Response } from 'express';
import { describe, expect, it } from 'vitest';
import { rateLimit } from './rateLimit.js';

function setup(limit: number, windowMs: number) {
  let time = 1_000_000;
  const limiter = rateLimit({ limit, windowMs, key: (req) => req.headers['x-user'] as string, now: () => time });

  function hit(user: string) {
    const res = {
      statusCode: 200,
      headers: {} as Record<string, string>,
      body: undefined as unknown,
      setHeader(name: string, value: string) {
        this.headers[name] = value;
      },
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json(body: unknown) {
        this.body = body;
      },
    };
    let passed = false;
    limiter({ headers: { 'x-user': user } } as unknown as Request, res as unknown as Response, () => {
      passed = true;
    });
    return { passed, res };
  }

  return { hit, advance: (ms: number) => (time += ms) };
}

describe('rateLimit', () => {
  it('lets `limit` requests through per window, then answers 429 with Retry-After', () => {
    const { hit, advance } = setup(3, 60_000);
    expect([hit('a'), hit('a'), hit('a')].every((r) => r.passed)).toBe(true);

    advance(20_000);
    const refused = hit('a');
    expect(refused.passed).toBe(false);
    expect(refused.res.statusCode).toBe(429);
    expect(refused.res.body).toEqual({ error: 'Too many requests' });
    // The oldest request leaves the window 40 s later.
    expect(refused.res.headers['Retry-After']).toBe('40');
  });

  it('counts each key separately', () => {
    const { hit } = setup(1, 60_000);
    expect(hit('a').passed).toBe(true);
    expect(hit('b').passed).toBe(true);
    expect(hit('a').passed).toBe(false);
  });

  it('slides: a request is allowed again once the oldest one is a window old', () => {
    const { hit, advance } = setup(2, 60_000);
    hit('a');
    advance(30_000);
    hit('a');
    advance(29_999);
    expect(hit('a').passed).toBe(false);
    advance(1);
    expect(hit('a').passed).toBe(true);
    // The second request (at 30 s) still counts: the window holds two again.
    expect(hit('a').passed).toBe(false);
  });

  it('refused requests do not extend the wait', () => {
    const { hit, advance } = setup(1, 60_000);
    hit('a');
    for (let i = 0; i < 5; i++) {
      advance(10_000);
      hit('a');
    }
    advance(10_000);
    expect(hit('a').passed).toBe(true);
  });
});
