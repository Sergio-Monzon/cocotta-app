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

/** A recipe already cooked, in a week already celebrated, far from any level: the plainest mark. */
const PLAIN: MarkFacts = {
  marksToday: 1,
  recipeToday: 'none',
  cookedBefore: true,
  markedThisWeek: true,
  contributions: 10,
  cooksDaily: false,
};

const mark = (facts: Partial<MarkFacts>) => decideMark({ ...PLAIN, ...facts });

const BRIEF = { ok: true, celebration: 'brief', level: undefined };
const COMPLETE = { ok: true, celebration: 'complete', level: undefined };

// PO-22.1: one mark for each recipe and day, and 15 a day.
describe('whether a recipe can be marked as cooked', () => {
  it('refuses a second mark of the same recipe on the same day', () => {
    expect(mark({ recipeToday: 'marked' })).toEqual({ ok: false, refusal: 'already_marked' });
  });

  it('takes 15 marks a day and refuses the next one', () => {
    expect(MAX_MARKS_PER_DAY).toBe(15);
    expect(mark({ marksToday: 14 }).ok).toBe(true);
    expect(mark({ marksToday: 15 })).toEqual({ ok: false, refusal: 'day_full' });
  });

  it('says that the recipe is already marked before saying that the day is full', () => {
    expect(mark({ recipeToday: 'marked', marksToday: 15 })).toEqual({
      ok: false,
      refusal: 'already_marked',
    });
  });

  // `marksToday` also has the withdrawn ones, so marking and withdrawing does not go on forever.
  it('refuses to mark again a recipe whose mark was withdrawn if the day is full', () => {
    expect(mark({ recipeToday: 'withdrawn', marksToday: 15 })).toEqual({
      ok: false,
      refusal: 'day_full',
    });
  });
});

describe('how a mark is celebrated', () => {
  // PO-8
  it('is brief for a recipe already cooked in a week already celebrated', () => {
    expect(mark({})).toEqual(BRIEF);
  });

  it('is complete for the first mark of the week, also of a recipe already cooked', () => {
    expect(mark({ markedThisWeek: false })).toEqual(COMPLETE);
  });

  it('is complete for each recipe cooked for the first time', () => {
    expect(mark({ cookedBefore: false })).toEqual(COMPLETE);
  });

  // PO-18
  it('is complete only for the first mark of the week for who cooks every day', () => {
    expect(mark({ cooksDaily: true, cookedBefore: false })).toEqual(BRIEF);
    expect(mark({ cooksDaily: true, markedThisWeek: false })).toEqual(COMPLETE);
  });

  // E10-3
  it.each([
    [4, 1],
    [24, 2],
    [99, 3],
  ])('is complete, with the level, for the contribution after %i', (contributions, level) => {
    const facts = { cookedBefore: false, contributions, cooksDaily: true };
    expect(mark(facts)).toEqual({ ok: true, celebration: 'complete', level });
  });

  // COM-3: the same recipe only contributes once.
  it('reaches no level with a recipe already cooked', () => {
    expect(mark({ contributions: 4 })).toEqual(BRIEF);
  });

  // PO-23.B
  it('is brief when the mark of that recipe was withdrawn that day', () => {
    expect(mark({ recipeToday: 'withdrawn', cookedBefore: false })).toEqual(BRIEF);
  });

  it('is brief then even if it reaches a level, which it says', () => {
    const facts = { recipeToday: 'withdrawn', cookedBefore: false, contributions: 4 } as const;
    expect(mark(facts)).toEqual({ ok: true, celebration: 'brief', level: 1 });
  });

  it('follows the order of the rules whatever the facts are', async () => {
    await fc.assert(
      fc.property(
        fc.record<MarkFacts>({
          marksToday: fc.integer({ min: 0, max: 20 }),
          recipeToday: fc.constantFrom('none', 'marked', 'withdrawn'),
          cookedBefore: fc.boolean(),
          markedThisWeek: fc.boolean(),
          contributions: fc.integer({ min: 0, max: 120 }),
          cooksDaily: fc.boolean(),
        }),
        (facts) => {
          const decision = decideMark(facts);
          expect(decision.ok).toBe(facts.recipeToday !== 'marked' && facts.marksToday < 15);
          if (!decision.ok) return;
          if (facts.recipeToday === 'withdrawn') expect(decision.celebration).toBe('brief');
          else if (decision.level !== undefined || !facts.markedThisWeek) {
            expect(decision.celebration).toBe('complete');
          }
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
