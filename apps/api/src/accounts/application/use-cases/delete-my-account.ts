import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { CodedError, codeOf } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { AccountPhotos } from '../ports/account-photos.js';
import type { AccountSettingsStore } from '../ports/account-settings-store.js';
import type { IdentityProvider } from '../ports/identity-provider.js';

/**
 * `DELETE /me`: the account of the session, for good (ADR-0011, «Borrar la cuenta», D-DELETE). The
 * route asks the guard for a session that was not revoked and a sign-in of 5 minutes ago at most
 * (D-DELETERECENT, D-DELETEAPI), so this only receives the account. In one transaction:
 *
 * 1. lock the row of the account, so that a second deletion of the same account waits, and then
 *    finds no row: `ACCOUNT_NOT_FOUND`, as the guard answers once the row is gone;
 * 2. the README account refuses with `ACCOUNT_PROTECTED`, before anything is touched: anyone may hold
 *    its password (D-DELETE, D-READMEALIAS). The flag is part of the row, read under the same lock;
 * 3. delete its row, and its private recipes with it: the database notes their photos by itself
 *    (ADR-0016). The public ones stay whole, and belong to nobody (D-KEEPPHOTOS, ADR-0018 § 5).
 *    The key of its alias stays in the table of keys, retired, so that nobody can
 *    take that alias again (ADR-0013 § 6);
 * 4. delete its user in Identity Platform, which also ends every session of it, before the commit:
 *    if that fails, everything rolls back with the error of Identity Platform, and the person can
 *    try again. A user that is already gone is no failure (`deleteUser` below);
 * 5. commit. If the commit fails once the user is gone, the row stays with no user to sign in or to
 *    try again with: `ACCOUNT_DELETION_NOT_COMMITTED`, a 500 that reaches Sentry with its code and
 *    nothing else, never the uid (D-SENTRY).
 *
 * After the commit, the files of its photos go from the storage, which cannot roll back.
 */
/**
 * The deletions that one instance runs at once, as the sign-up (`MAX_SIGN_UPS_AT_ONCE`): each holds a
 * connection of the pool and the lock of its row while Identity Platform answers, and the pool has 5
 * (`MAX_CONNECTIONS`). With 2, at least 3 are always left for every other route. A third answers
 * `ACCOUNT_DELETION_BUSY`, before it touches the store.
 */
const MAX_DELETIONS_AT_ONCE = 2;

export class DeleteMyAccount {
  constructor(
    private readonly store: AccountSettingsStore,
    private readonly photos: AccountPhotos,
    private readonly identity: IdentityProvider,
  ) {}

  /** The deletions not finished yet. The module builds a single `DeleteMyAccount`. */
  private running = 0;

  async execute(account: SignedInAccount): Promise<void> {
    if (this.running >= MAX_DELETIONS_AT_ONCE) throw new CodedError(CODES.ACCOUNT_DELETION_BUSY);
    this.running += 1;
    try {
      await this.deleteAccount(account);
    } finally {
      this.running -= 1;
    }
  }

  private async deleteAccount(account: SignedInAccount): Promise<void> {
    // Whether the user is gone: if the transaction still fails then, only its commit can have
    // failed. A property, because the work sets it from a callback, where the compiler does not
    // follow an assignment to a local variable.
    const progress = { userDeleted: false };
    try {
      await this.store.inTransaction(async (transaction) => {
        const settings = await transaction.lock(account.id);
        if (settings === undefined) throw new CodedError(CODES.ACCOUNT_NOT_FOUND);
        if (settings.protected) throw new CodedError(CODES.ACCOUNT_PROTECTED);
        await transaction.delete(account.id);
        await this.deleteUser(account.id);
        progress.userDeleted = true;
      });
    } catch (error) {
      if (progress.userDeleted) throw new CodedError(CODES.ACCOUNT_DELETION_NOT_COMMITTED);
      throw error;
    }
    await this.photos.deleteLeftFiles();
  }

  /**
   * `IDENTITY_USER_NOT_FOUND` means that the user is already gone, as after a deletion in the
   * console: what this step wants is done. Rolling back would keep a row that nobody can use, since
   * no token of that user is accepted any more, nor delete through the API. Any other failure rolls
   * the deletion back.
   */
  private async deleteUser(uid: string): Promise<void> {
    try {
      await this.identity.deleteUser(uid);
    } catch (failure) {
      if (codeOf(failure) !== CODES.IDENTITY_USER_NOT_FOUND) throw failure;
    }
  }
}
