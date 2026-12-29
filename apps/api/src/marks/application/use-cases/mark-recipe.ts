import {
  decideMark,
  effectiveTimeZone,
  localDateOf,
  startOfWeek,
  type Celebration,
  type LocalDate,
} from '@cocotta/domain';

import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import type { Clock } from '../../../shared/clock/clock.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { MarkStore } from '../ports/mark-store.js';

export interface SavedMark {
  readonly day: LocalDate;
  readonly celebration: Celebration;
  /** The level that the account reaches with it, or `null`. */
  readonly level: number | null;
}

/** «Marcar como cocinada» (COM-3), on the day that it is now for the account (PO-22.1). */
export class MarkRecipe {
  constructor(
    private readonly marks: MarkStore,
    private readonly clock: Clock,
  ) {}

  execute(account: SignedInAccount, recipeId: string): Promise<SavedMark> {
    return this.marks.inTransaction(async (transaction) => {
      const cook = await transaction.lock(account.id);
      if (cook === undefined) throw new CodedError(CODES.ACCOUNT_NOT_FOUND);
      if (!(await transaction.canSee(account.id, recipeId))) {
        throw new CodedError(CODES.RECIPE_NOT_FOUND);
      }

      // Read after the lock: the account may have waited past midnight for another change to end.
      const now = this.clock.now();
      const day = localDateOf(now, effectiveTimeZone(cook.timeZone, now));
      const key = { accountId: account.id, recipeId, day };
      const facts = await transaction.facts(key, startOfWeek(day));
      const decision = decideMark({ ...facts, cooksDaily: cook.cooksDaily });
      if (!decision.ok) {
        throw decision.refusal === 'already_marked'
          ? new CodedError(CODES.RECIPE_ALREADY_MARKED)
          : new CodedError(CODES.MARKS_DAILY_FULL);
      }

      await transaction.add(key, now);
      return { day, celebration: decision.celebration, level: decision.level ?? null };
    });
  }
}
