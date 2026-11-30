import { describe, expect, it } from 'vitest';

import { AuthenticateAccount } from '../../../src/accounts/application/use-cases/authenticate-account.js';
import { CodedError } from '../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../src/shared/errors/codes.js';
import { fakeAccounts, fakeIdentity, identityOf } from '../../support/fakes.js';

const ANA = '6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';
const STRANGER = 'made-by-hand-in-the-console';

describe('AuthenticateAccount', () => {
  it('gives the account of the token, with what the token says about it', async () => {
    const identity = fakeIdentity({ 'token-of-ana': identityOf(ANA, false) });
    const authenticate = new AuthenticateAccount(identity, fakeAccounts([ANA]));

    await expect(authenticate.execute('token-of-ana')).resolves.toEqual({
      id: ANA,
      emailVerified: false,
      signedInAt: new Date('2026-11-30T09:00:00Z'),
    });
  });

  // `checkRevoked` costs a request to Identity Platform each time, so only deleting the account and
  // changing the alias ask for it (ADR-0011). Here, the token alone, and nothing else.
  it('verifies the token without asking whether its session was revoked', async () => {
    const identity = fakeIdentity({ 'token-of-ana': identityOf(ANA, true) });

    await new AuthenticateAccount(identity, fakeAccounts([ANA])).execute('token-of-ana');

    expect(identity.verifyIdToken).toHaveBeenCalledOnce();
    expect(identity.verifyIdToken.mock.calls[0]).toEqual(['token-of-ana']);
  });

  // A deleted account, a sign-up that did not finish or a user made by hand in the console: a valid
  // token, and no account here (ADR-0011).
  it('refuses a valid token whose uid has no account', async () => {
    const identity = fakeIdentity({ 'token-of-a-stranger': identityOf(STRANGER, true) });
    const accounts = fakeAccounts([ANA]);

    const failure = new AuthenticateAccount(identity, accounts).execute('token-of-a-stranger');

    await expect(failure).rejects.toThrow(new CodedError(CODES.ACCOUNT_NOT_FOUND));
    expect(accounts.exists).toHaveBeenCalledWith(STRANGER);
  });

  it('lets the error of the provider through as it is, and then asks nothing of the accounts', async () => {
    const expired = new CodedError(CODES.IDENTITY_TOKEN_EXPIRED);
    const identity = fakeIdentity();
    identity.verifyIdToken.mockRejectedValue(expired);
    const accounts = fakeAccounts([ANA]);

    const failure = new AuthenticateAccount(identity, accounts).execute('old');

    await expect(failure).rejects.toBe(expired);
    expect(accounts.exists).not.toHaveBeenCalled();
  });

  it('lets an error of the accounts table through as it is', async () => {
    const lost = new Error('Connection terminated unexpectedly');
    const accounts = fakeAccounts();
    accounts.exists.mockRejectedValue(lost);
    const identity = fakeIdentity({ 'token-of-ana': identityOf(ANA, true) });

    await expect(new AuthenticateAccount(identity, accounts).execute('token-of-ana')).rejects.toBe(
      lost,
    );
  });
});
