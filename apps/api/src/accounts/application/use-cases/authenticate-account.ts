import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { AccountRepository } from '../ports/account-repository.js';
import type { IdentityProvider } from '../ports/identity-provider.js';

/**
 * Who sent an ID token: steps 2 and 3 of the guard of ADR-0011. The guard runs it on every request
 * that needs a session, and decides the rest, such as the email gate, from the route.
 */
export class AuthenticateAccount {
  constructor(
    private readonly identity: IdentityProvider,
    private readonly accounts: AccountRepository,
  ) {}

  /**
   * The account of `idToken`. Fails with the error of the provider if it does not accept the token,
   * and with `ACCOUNT_NOT_FOUND` if it does but no account here has its uid: a deleted account, a
   * sign-up that did not finish or a user made by hand in the console.
   */
  async execute(idToken: string): Promise<SignedInAccount> {
    // Never `checkRevoked`: it costs a request to Identity Platform each time, so only deleting the
    // account and changing the alias ask for it. The row below already refuses a deleted account.
    const { uid, emailVerified, signedInAt } = await this.identity.verifyIdToken(idToken);
    if (!(await this.accounts.exists(uid))) throw new CodedError(CODES.ACCOUNT_NOT_FOUND);
    return { id: uid, emailVerified, signedInAt };
  }
}
