import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  canWithdrawMark,
  contributionLevel,
  CONTRIBUTION_LEVELS,
  decideMark,
  MAX_MARKS_PER_DAY,
} from '../../src/marks/marks.js';
import type { MarkFacts } from '../../src/marks/marks.js';

const MADRID = 'Europe/Madrid';

/** A recipe already cooked, far from any level: the plainest mark. */
const PLAIN: MarkFacts = {
  marksToday: 1,
  markedToday: false,
  cookedBefore: true,
  contributions: 10,
};

const mark = (facts: Partial<MarkFacts>) => decideMark({ ...PLAIN, ...facts });

const NO_LEVEL = { ok: true, level: undefined };

// PO-22.1: one mark for each recipe and day, and 15 a day.
describe('whether a recipe can be marked as cooked', () => {
  it('refuses a second mark of the same recipe on the same day', () => {
    expect(mark({ markedToday: true })).toEqual({ ok: false, refusal: 'already_marked' });
  });

  it('takes 15 marks a day and refuses the next one', () => {
    expect(MAX_MARKS_PER_DAY).toBe(15);
    expect(mark({ marksToday: 14 }).ok).toBe(true);
    expect(mark({ marksToday: 15 })).toEqual({ ok: false, refusal: 'day_full' });
  });

  it('says that the recipe is already marked before saying that the day is full', () => {
    expect(mark({ markedToday: true, marksToday: 15 })).toEqual({
      ok: false,
      refusal: 'already_marked',
    });
  });
});

describe('the level that a mark reaches', () => {
  // E10-3
  it.each([
    [4, 1],
    [24, 2],
    [99, 3],
  ])('says it for the contribution after %i', (contributions, level) => {
    expect(mark({ cookedBefore: false, contributions })).toEqual({ ok: true, level });
  });

  it('says none for any other', () => {
    expect(mark({ cookedBefore: false })).toEqual(NO_LEVEL);
  });

  // COM-3: the same recipe only contributes once.
  it('says none for a recipe already cooked', () => {
    expect(mark({ contributions: 4 })).toEqual(NO_LEVEL);
  });

  it('follows the order of the rules whatever the facts are', async () => {
    await fc.assert(
      fc.property(
        fc.record<MarkFacts>({
          marksToday: fc.integer({ min: 0, max: 20 }),
          markedToday: fc.boolean(),
          cookedBefore: fc.boolean(),
          contributions: fc.integer({ min: 0, max: 120 }),
        }),
        (facts) => {
          const decision = decideMark(facts);
          expect(decision.ok).toBe(!facts.markedToday && facts.marksToday < 15);
          if (!decision.ok) return;
          if (facts.cookedBefore) expect(decision.level).toBeUndefined();
        },
      ),
    );
  });
});

// COM-2
describe('the level of the contributions', () => {
  it('has three, at 5, 25 and 100', () => {
    expect(CONTRIBUTION_LEVELS).toEqual([5, 25, 100]);
  });

  it.each([
    [0, 0],
    [4, 0],
    [5, 1],
    [24, 1],
    [25, 2],
    [99, 2],
    [100, 3],
    [5000, 3],
  ])('is, with %i, the level %i', (contributions, level) => {
    expect(contributionLevel(contributions)).toBe(level);
  });
});

// PO-23.A: until local midnight, and for the 30 minutes after it.
describe('whether a mark can still be withdrawn', () => {
  it.each([
    ['at once', '2026-12-29T22:58:00Z', true],
    ['20 minutes after midnight', '2026-12-29T23:20:00Z', true],
    ['just before the 30 minutes are over', '2026-12-29T23:29:59.999Z', true],
    ['when the 30 minutes are over', '2026-12-29T23:30:00Z', false],
    ['the day after', '2026-12-30T12:00:00Z', false],
  ])('answers for a mark of the 29th in Madrid, %s', (_when, now, answer) => {
    expect(canWithdrawMark('2026-12-29', new Date(now), MADRID)).toBe(answer);
  });

  it('counts the day of the account, not that of UTC', () => {
    const now = new Date('2026-12-30T04:00:00Z');
    expect(canWithdrawMark('2026-12-29', now, 'America/Mexico_City')).toBe(true);
    expect(canWithdrawMark('2026-12-29', now, MADRID)).toBe(false);
  });

  // The mark keeps the day it had, and the account can move west afterwards.
  it('takes a mark whose day has not started yet in the new time zone', () => {
    const now = new Date('2026-12-29T23:40:00Z');
    expect(canWithdrawMark('2026-12-30', now, 'America/Mexico_City')).toBe(true);
  });
});
