import { describe, expect, it } from 'vitest';

import { secondsUntilFree } from '../../../src/recipes/application/use-cases/daily-quota.js';

// A place of the day frees when the oldest of what counts leaves (ADR-0017).
describe('when a quota of a day has a place again', () => {
  it('has one now while fewer than the limit count', () => {
    expect(secondsUntilFree([], 2)).toBeUndefined();
    expect(secondsUntilFree([10], 2)).toBeUndefined();
  });

  it('frees when the oldest leaves, with the limit full', () => {
    expect(secondsUntilFree([10, 20], 2)).toBe(10);
  });

  // Two saved at once can pass the last place: then one more has to leave first.
  it('waits for as many as go past the limit', () => {
    expect(secondsUntilFree([10, 20, 30], 2)).toBe(20);
  });
});
