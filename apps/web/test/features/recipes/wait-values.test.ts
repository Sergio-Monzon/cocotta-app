import { describe, expect, it } from 'vitest';

import { retryAfterOf, waitValues } from '../../../src/features/recipes/wait-values';

const NOW = new Date(2026, 11, 22, 10, 0, 0);

describe('when a quota of a day has a place again', () => {
  it('is today, up to the next minute', () => {
    expect(waitValues(3_570, NOW)).toEqual({ cuando: 'hoy', hora: new Date(2026, 11, 22, 11, 0) });
    expect(waitValues(60, NOW)).toEqual({ cuando: 'hoy', hora: new Date(2026, 11, 22, 10, 1) });
  });

  it('is tomorrow past midnight', () => {
    expect(waitValues(86_400, NOW)).toEqual({
      cuando: 'manana',
      hora: new Date(2026, 11, 23, 10, 0),
    });
  });

  it('says nothing of a time when the answer did not say', () => {
    expect(waitValues(undefined, NOW).cuando).toBe('otro');
  });
});

describe('the seconds of Retry-After', () => {
  const answer = (value?: string) =>
    new Response(null, { headers: value === undefined ? {} : { 'retry-after': value } });

  it('reads a whole number', () => {
    expect(retryAfterOf(answer('3600'))).toBe(3_600);
  });

  // HTTP also allows a date, which the API never sends.
  it('reads nothing else', () => {
    for (const value of [undefined, '', '1.5', '-1', 'Tue, 22 Dec 2026 11:00:00 GMT']) {
      expect(retryAfterOf(answer(value))).toBeUndefined();
    }
  });
});
