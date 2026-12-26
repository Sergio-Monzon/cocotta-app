import { changeTimeZone, parseTimeZone } from '@cocotta/domain';

import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import type { DrawnAvatar } from '../../../shared/avatars/avatar.js';
import type { Clock } from '../../../shared/clock/clock.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { AccountPhotos } from '../ports/account-photos.js';
import type {
  AccessibilityChoices,
  AccountSettingsChanges,
  AccountSettingsStore,
  OnboardingAnswer,
} from '../ports/account-settings-store.js';
import { myAccountOf, readMyAccount, type MyAccount } from './get-my-account.js';

/** What Ajustes changes with `PATCH /me`. A field that is missing stays as it was. */
export interface MyAccountChanges {
  /** The zone of the device, as written (D-TZPICK). */
  timeZone?: string;
  onboardingAnswer?: OnboardingAnswer;
  /** All four choices of ACC-1, which replace those that the account had (D-ACCSYNC). */
  accessibility?: AccessibilityChoices;
  /** The initial or one of our drawings. A photo is a file, and has its own use case (D-AVATAR). */
  avatar?: DrawnAvatar;
}

/**
 * `PATCH /me`: the time zone, the answer of 17a, the choices of ACC-1 and the image of the person (D-TZ,
 * D-TZPICK, D-ONBOARDINGAJUSTES, D-ACCSYNCAPI, D-AVATAR).
 *
 * 1. The rules of the domain, before anything is touched: a zone that is not IANA is refused with
 *    `TIME_ZONE_INVALID`.
 * 2. One transaction that locks the row of the account, reads it, and writes only what was sent. A
 *    new zone counts from the next local day, in the zone in force, and today keeps its zone
 *    (`changeTimeZone`). The choices of ACC-1 replace the old ones whole: the last change wins. With
 *    the row locked, a second change of the same account, or a change of its alias, waits for this
 *    one, and then works on what it left.
 * 3. After the commit, the file of the photo that another image replaced, if there was one.
 *
 * Nothing to change is no change at all, as an empty merge patch (RFC 7396): the answer is the
 * account as it is, read without a transaction.
 */
export class UpdateMyAccount {
  constructor(
    private readonly store: AccountSettingsStore,
    private readonly clock: Clock,
    private readonly photos: AccountPhotos,
  ) {}

  async execute(account: SignedInAccount, changes: MyAccountChanges): Promise<MyAccount> {
    const timeZone = changes.timeZone === undefined ? undefined : parsed(changes.timeZone);
    const { onboardingAnswer, accessibility, avatar } = changes;
    if (
      [timeZone, onboardingAnswer, accessibility, avatar].every((change) => change === undefined)
    ) {
      return readMyAccount(this.store, account, this.clock.now(), this.photos);
    }

    const changed = await this.store.inTransaction(async (transaction) => {
      const settings = await transaction.lock(account.id);
      if (settings === undefined) throw new CodedError(CODES.ACCOUNT_NOT_FOUND);
      const now = this.clock.now();
      const written: Omit<AccountSettingsChanges, 'alias'> = {
        ...(timeZone === undefined
          ? {}
          : { timeZone: changeTimeZone(settings.timeZone, timeZone, now) }),
        ...(onboardingAnswer === undefined ? {} : { onboardingAnswer }),
        ...(accessibility === undefined ? {} : { accessibility }),
        ...(avatar === undefined ? {} : { avatar }),
      };
      await transaction.update(account.id, written);
      return myAccountOf({ ...settings, ...written }, account.emailVerified, now, this.photos);
    });
    if (avatar !== undefined) await this.photos.deleteReplaced();
    return changed;
  }
}

/** The zone as `Intl` names it, or `TIME_ZONE_INVALID` if it is not an IANA zone (D-TZ). */
function parsed(timeZone: string): string {
  const result = parseTimeZone(timeZone);
  if (!result.ok) throw new CodedError(CODES.TIME_ZONE_INVALID);
  return result.timeZone;
}
