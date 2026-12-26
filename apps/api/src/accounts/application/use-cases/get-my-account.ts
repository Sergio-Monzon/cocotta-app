import {
  aliasChangeWindow,
  settleTimeZone,
  type AliasChangeWindow,
  type PendingTimeZone,
} from '@cocotta/domain';

import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { avatarViewOf, type AvatarView } from '../../../shared/avatars/avatar.js';
import type { Clock } from '../../../shared/clock/clock.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { AccountPhotos } from '../ports/account-photos.js';
import type {
  AccessibilityChoices,
  AccountSettings,
  AccountSettingsStore,
  OnboardingAnswer,
} from '../ports/account-settings-store.js';

/**
 * The account of the session as the web needs it (ADR-0011, G2 § 15): for its routes, whether the
 * email is verified and whether 17a has an answer; for Perfil › Ajustes, the alias and when it can
 * change, and the zone with its pending change; and, for the sign-in, the choices of ACC-1 (D-ACCSYNC).
 * Nothing else: no id, and no email, which lives in Identity Platform.
 */
export interface MyAccount {
  alias: string;
  /** What the token of this request says, not a column: Identity Platform keeps it. */
  emailVerified: boolean;
  /** The zone in force at the instant of the request (D-TZ). */
  timeZone: string;
  /** A change that waits for its day, or `null`. */
  pendingTimeZone: PendingTimeZone | null;
  onboardingAnswer: OnboardingAnswer | null;
  /** D-ALIASFREQ, counted in the zone in force (ADR-0013 § 7). */
  aliasChange: AliasChangeWindow;
  /** `null` until the first sign-in gives the account those of the device (D-ACCSYNC). */
  accessibility: AccessibilityChoices | null;
  /** D-AVATAR. */
  avatar: AvatarView;
}

/**
 * `settings` as they stand at `now`. A pending zone whose day has come is shown as the zone in
 * force, and the next change of alias is counted in it, without writing anything: the next change of
 * zone settles the row (`changeTimeZone`).
 */
export async function myAccountOf(
  settings: AccountSettings,
  emailVerified: boolean,
  now: Date,
  photos: Pick<AccountPhotos, 'linkTo'>,
): Promise<MyAccount> {
  const { timeZone, pending } = settleTimeZone(settings.timeZone, now);
  return {
    alias: settings.alias,
    emailVerified,
    timeZone,
    pendingTimeZone: pending,
    onboardingAnswer: settings.onboardingAnswer,
    aliasChange: aliasChangeWindow({ lastChangedAt: settings.aliasChangedAt, timeZone, now }),
    accessibility: settings.accessibility,
    avatar: await avatarViewOf(settings.avatar, (photoKey) => photos.linkTo(photoKey)),
  };
}

/** The account of `account`, read with no lock. Its row may be gone since the guard looked. */
export async function readMyAccount(
  store: AccountSettingsStore,
  account: SignedInAccount,
  now: Date,
  photos: Pick<AccountPhotos, 'linkTo'>,
): Promise<MyAccount> {
  const settings = await store.read(account.id);
  if (settings === undefined) throw new CodedError(CODES.ACCOUNT_NOT_FOUND);
  return myAccountOf(settings, account.emailVerified, now, photos);
}

/**
 * `GET /me`. The account is always that of the session, which the guard found: no request can name
 * another one. An account deleted after the guard let the request through answers as the guard would
 * have, `ACCOUNT_NOT_FOUND`.
 */
export class GetMyAccount {
  constructor(
    private readonly store: AccountSettingsStore,
    private readonly clock: Clock,
    private readonly photos: AccountPhotos,
  ) {}

  execute(account: SignedInAccount): Promise<MyAccount> {
    return readMyAccount(this.store, account, this.clock.now(), this.photos);
  }
}
