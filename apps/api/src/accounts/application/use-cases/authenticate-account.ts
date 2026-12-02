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
   *
   * `checkRevoked` also asks the provider whether the session was revoked. It costs a request to
   * Identity Platform each time, so the guard only asks it for a route marked
   * `@RequireFreshSession()`: changing the alias and deleting the account (D-FRESHSESSION). Every
   * other route takes a revoked session for up to the hour that its token lasts, and the row below
   * already refuses a deleted account at once.
   */
  async execute(
    idToken: string,
    { checkRevoked = false }: { checkRevoked?: boolean } = {},
  ): Promise<SignedInAccount> {
    const { uid, emailVerified, signedInAt } = await this.identity.verifyIdToken(idToken, {
      checkRevoked,
    });
    if (!(await this.accounts.exists(uid))) throw new CodedError(CODES.ACCOUNT_NOT_FOUND);
    return { id: uid, emailVerified, signedInAt };
  }
}
