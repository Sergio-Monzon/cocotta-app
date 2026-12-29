import { canWithdrawMark, effectiveTimeZone, type LocalDate } from '@cocotta/domain';

import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import type { Clock } from '../../../shared/clock/clock.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { MarkStore } from '../ports/mark-store.js';

/**
 * «Deshacer» and «Quitar la marca de hoy» (PO-23.A). It never looks at the recipe, which its author may
 * have deleted or made private since. Nothing to withdraw is what was asked for, so it is no error.
 */
export class WithdrawMark {
  constructor(
    private readonly marks: MarkStore,
    private readonly clock: Clock,
  ) {}

  execute(account: SignedInAccount, recipeId: string, day: LocalDate): Promise<void> {
    return this.marks.inTransaction(async (transaction) => {
      const cook = await transaction.lock(account.id);
      if (cook === undefined) throw new CodedError(CODES.ACCOUNT_NOT_FOUND);
      const now = this.clock.now();
      if (!canWithdrawMark(day, now, effectiveTimeZone(cook.timeZone, now))) {
        throw new CodedError(CODES.MARK_DAY_OVER);
      }
      await transaction.withdraw({ accountId: account.id, recipeId, day }, now);
    });
  }
}
