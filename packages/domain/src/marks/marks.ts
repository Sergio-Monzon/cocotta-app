/**
 * Marking a recipe as cooked: whether it can be done, how it is celebrated and whether it can still be
 * withdrawn (COM-3, COM-2, PO-8, PO-18, PO-22.1 and PO-23).
 *
 * The day of a mark is that of the time zone of the account when it was made, and it stays with it. A
 * withdrawn mark is not deleted: it only counts for the marks of the day and for the first of the week.
 */
import { localDateOf } from '../time-zone/local-date.js';
import type { LocalDate } from '../time-zone/local-date.js';

/** COM-3: what stops an account from raising the counters of many recipes at once. */
export const MAX_MARKS_PER_DAY = 15;

/** COM-2: the contributions of each level. The first one is level 1. */
export const CONTRIBUTION_LEVELS = [5, 25, 100] as const;

/** Whoever marks just before midnight can still withdraw it from the screen they had open. */
const WITHDRAWAL_MARGIN_MS = 30 * 60 * 1000;

/** What the marks of a person say before the new one. */
export interface MarkFacts {
  /** The marks of today, also the withdrawn ones. */
  readonly marksToday: number;
  /** What happened today with this recipe. `withdrawn` if it has no other mark that counts. */
  readonly recipeToday: 'none' | 'marked' | 'withdrawn';
  /** Whether this recipe has any mark that was not withdrawn, of any day. */
  readonly cookedBefore: boolean;
  /**
   * Whether there is any mark since Monday, also withdrawn. The first of the week is always celebrated
   * as such, and withdrawing it does not bring that back (PO-23.B).
   */
  readonly markedThisWeek: boolean;
  /** The recipes cooked, each one once, and those published. */
  readonly contributions: number;
  /** «Cocino a diario», the answer of the account now. */
  readonly cooksDaily: boolean;
}

export type MarkRefusal = 'already_marked' | 'day_full';

export type Celebration = 'complete' | 'brief';

export type MarkDecision =
  | {
      readonly ok: true;
      readonly celebration: Celebration;
      /** The level that this mark reaches, if it reaches one. */
      readonly level: number | undefined;
    }
  | { readonly ok: false; readonly refusal: MarkRefusal };

/** The level of so many contributions, or 0 before the first one. */
export function contributionLevel(contributions: number): number {
  return CONTRIBUTION_LEVELS.filter((needed) => contributions >= needed).length;
}

function celebrationOf(facts: MarkFacts, reachesLevel: boolean): Celebration {
  // The order is that of the rules: PO-23.B, the levels, PO-18 and PO-8.
  if (facts.recipeToday === 'withdrawn') return 'brief';
  if (reachesLevel || !facts.markedThisWeek) return 'complete';
  return facts.cooksDaily || facts.cookedBefore ? 'brief' : 'complete';
}

export function decideMark(facts: MarkFacts): MarkDecision {
  if (facts.recipeToday === 'marked') return { ok: false, refusal: 'already_marked' };
  if (facts.marksToday >= MAX_MARKS_PER_DAY) return { ok: false, refusal: 'day_full' };

  // Only the first time that a recipe is cooked contributes.
  const after = contributionLevel(facts.contributions + (facts.cookedBefore ? 0 : 1));
  const level = after > contributionLevel(facts.contributions) ? after : undefined;
  return { ok: true, celebration: celebrationOf(facts, level !== undefined), level };
}

/**
 * PO-23.A: until midnight in the time zone of the account, and for 30 minutes after it. The day of the
 * mark can also be tomorrow, for whoever has moved west since.
 */
export function canWithdrawMark(day: LocalDate, now: Date, timeZone: string): boolean {
  return localDateOf(new Date(now.getTime() - WITHDRAWAL_MARGIN_MS), timeZone) <= day;
}
