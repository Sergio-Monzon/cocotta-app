import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import type { Clock } from '../../../shared/clock/clock.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { AccountPhotos } from '../ports/account-photos.js';
import type { AccountSettingsStore } from '../ports/account-settings-store.js';
import { myAccountOf, type MyAccount } from './get-my-account.js';

/**
 * `PUT /me/photo`: a photo of their own as the image of the person, in place of the one they had
 * (D-AVATAR). It takes the way of the photo of a recipe, with its limits (ADR-0016, ADR-0017), and the
 * row changes once the file is stored, in a transaction that locks it.
 */
export class SetMyPhoto {
  constructor(
    private readonly store: AccountSettingsStore,
    private readonly clock: Clock,
    private readonly photos: AccountPhotos,
  ) {}

  async execute(account: SignedInAccount, upload: AsyncIterable<Uint8Array>): Promise<MyAccount> {
    const settings = await this.photos.receive(account.id, upload, (photoKey) =>
      this.store.inTransaction(async (transaction) => {
        const current = await transaction.lock(account.id);
        if (current === undefined) return undefined;
        const avatar = { kind: 'photo', photoKey } as const;
        await transaction.update(account.id, { avatar });
        return { ...current, avatar };
      }),
    );
    if (settings === undefined) throw new CodedError(CODES.ACCOUNT_NOT_FOUND);
    return myAccountOf(settings, account.emailVerified, this.clock.now(), this.photos);
  }
}
