import { effectiveTimeZone, localDateOf, type LocalDate } from '@cocotta/domain';

import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import type { Clock } from '../../../shared/clock/clock.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { MarkStore } from '../ports/mark-store.js';

/**
 * «La has cocinado hoy». It never looks at the recipe: a mark stays after its author makes it private, and
 * can still be withdrawn.
 */
export class ReadTodaysMark {
  constructor(
    private readonly marks: MarkStore,
    private readonly clock: Clock,
  ) {}

  async execute(account: SignedInAccount, recipeId: string): Promise<{ day: LocalDate | null }> {
    const cook = await this.marks.account(account.id);
    if (cook === undefined) throw new CodedError(CODES.ACCOUNT_NOT_FOUND);
    const now = this.clock.now();
    const day = localDateOf(now, effectiveTimeZone(cook.timeZone, now));
    const marked = await this.marks.isMarked({ accountId: account.id, recipeId, day });
    return { day: marked ? day : null };
  }
}
