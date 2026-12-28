import { parseAlias } from '@cocotta/domain';

import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import type { Clock } from '../../../shared/clock/clock.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { AccountSettingsStore, NewAlias } from '../ports/account-settings-store.js';
import { aliasError } from './alias-error.js';
import type { AccountPhotos } from '../ports/account-photos.js';
import { myAccountOf, type MyAccount } from './get-my-account.js';

/**
 * `PATCH /me/alias`: a new alias, once every 30 days, and the old one retired for good (ADR-0013
 * § 7, D-ALIASCHANGE, D-ALIASFREQ, D-ALIASFIRST). The route asks the guard for a session that was
 * not revoked (D-FRESHSESSION), because the change cannot be undone.
 *
 * 1. The rules of the domain, before anything is touched, each one with its own code: the
 *    characters, the length, the dots and the reserved aliases (rules 1 to 4 of ADR-0013 § 2).
 * 2. One transaction that locks the row of the account, so that two changes of the same account
 *    wait for each other and the second one finds the first already done.
 * 3. The README account refuses any change, its own alias too, with `ACCOUNT_PROTECTED`: anyone may
 *    hold its password, and a change would retire its alias for good (D-READMEALIAS). The flag is
 *    part of the row, so it is read under the same lock.
 * 4. The alias that the account already has is no change at all: it answers the account as it is,
 *    within the 30 days too, so that a resend after a lost answer does not fail.
 * 5. The 30 days, in local days of the zone in force, the same count that `GET /me` shows: too soon
 *    is `ALIAS_CHANGE_TOO_SOON`, before any key is touched.
 * 6. The new key into the table of keys, which fails if it is there: in use, retired or confusable
 *    with either, the account's own too (rule 5). That is `ALIAS_UNAVAILABLE`.
 * 7. The account points to the new key from now. The old key stays in the table, retired: nothing
 *    ever takes a key out of it.
 */
export class ChangeAlias {
  constructor(
    private readonly store: AccountSettingsStore,
    private readonly clock: Clock,
    private readonly photos: AccountPhotos,
  ) {}

  async execute(account: SignedInAccount, written: string): Promise<MyAccount> {
    const alias = parseAlias(written);
    if (!alias.ok) throw aliasError(alias.violation);

    return this.store.inTransaction(async (transaction) => {
      const settings = await transaction.lock(account.id);
      if (settings === undefined) throw new CodedError(CODES.ACCOUNT_NOT_FOUND);
      if (settings.protected) throw new CodedError(CODES.ACCOUNT_PROTECTED);
      const now = this.clock.now();
      const current = await myAccountOf(settings, account.emailVerified, now, this.photos);
      if (alias.alias === settings.alias) return current;
      if (!current.aliasChange.allowed) throw new CodedError(CODES.ALIAS_CHANGE_TOO_SOON);
      if (!(await transaction.reserveAliasKey(alias.key))) {
        throw new CodedError(CODES.ALIAS_UNAVAILABLE);
      }

      const changed: NewAlias = { alias: alias.alias, key: alias.key, at: now };
      await transaction.update(account.id, { alias: changed });
      return myAccountOf(
        { ...settings, alias: changed.alias, aliasChangedAt: now },
        account.emailVerified,
        now,
        this.photos,
      );
    });
  }
}
