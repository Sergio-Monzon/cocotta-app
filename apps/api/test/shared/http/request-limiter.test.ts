import { describe, expect, it } from 'vitest';

import { clientAddressOf, RequestLimiter } from '../../../src/shared/http/request-limiter.js';

describe('RequestLimiter (D-RATELIMIT)', () => {
  function limiter(perMinute: number, most?: number) {
    const clock = { now: 0 };
    return { clock, limiter: new RequestLimiter(perMinute, () => clock.now, most) };
  }
  const takes = (limit: RequestLimiter, source: string, times: number) =>
    Array.from({ length: times }, () => limit.take(source)).filter(Boolean).length;

  it('lets a source send all of them at once, and refuses one more', () => {
    const { limiter: limit } = limiter(3);
    expect(takes(limit, 'ana', 4)).toBe(3);
    expect(limit.take('bea')).toBe(true);
  });

  it('gives one back each 60 / perMinute seconds, and never more than perMinute', () => {
    const { limiter: limit, clock } = limiter(3);
    takes(limit, 'ana', 3);
    clock.now = 19_999;
    expect(limit.take('ana')).toBe(false);
    clock.now = 40_000;
    expect(limit.take('ana')).toBe(true);
    clock.now = 10 * 60_000;
    expect(takes(limit, 'ana', 4)).toBe(3);
  });

  // A refusal does not count: whoever keeps trying is not blocked for ever.
  it('counts only what it lets through', () => {
    const { limiter: limit, clock } = limiter(60);
    takes(limit, 'ana', 100);
    clock.now = 1_000;
    expect(limit.take('ana')).toBe(true);
  });

  it('forgets the source heard from the longest time ago when it has too many', () => {
    const { limiter: limit } = limiter(1, 2);
    limit.take('ana');
    limit.take('bea');
    limit.take('ana');
    limit.take('carla');
    expect(limit.take('ana')).toBe(false);
    expect(limit.take('bea')).toBe(true);
  });
});

describe('clientAddressOf', () => {
  it.each([
    ['the one that Google adds at the end', '1.1.1.1, 203.0.113.7', '203.0.113.7'],
    ['with spaces', ' 203.0.113.7 ', '203.0.113.7'],
    ['from repeated headers', ['1.1.1.1', '203.0.113.7'], '203.0.113.7'],
    ['the connection, without the header', undefined, '10.0.0.1'],
    ['the connection, with an empty header', '', '10.0.0.1'],
  ])('takes %s', (_, header, address) => {
    expect(clientAddressOf(header, '10.0.0.1')).toBe(address);
  });

  it('names an unknown source when there is nothing at all', () => {
    expect(clientAddressOf(undefined, undefined)).toBe('unknown');
  });
});
