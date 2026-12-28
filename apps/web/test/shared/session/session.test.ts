import { afterEach, describe, expect, it, vi } from 'vitest';

import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession, type IdentityUser } from '../../../src/shared/session/session';
import { mayBeSignedIn, keepSignedInMark } from '../../../src/shared/session/signed-in-mark';
import { deferred, FAKE_EMAIL, fakeIdentity, fakeUser, settle } from './fake-identity';

/** A session that follows `identity` once its SDK has loaded. */
async function following(identity = fakeIdentity()) {
  const reportError = vi.fn<ReportHandledError>();
  const session = createSession(() => Promise.resolve(identity.auth), reportError);
  const stop = session.follow();
  await settle();
  return { session, identity, stop, reportError };
}

// The session of the page (ADR-0011): what the SDK says about the person signed in, and the 401 of
// the API that ends it for c15. The screens read it through `useSession`, and the API client asks
// it for the person whose token signs each request.
describe('createSession', () => {
  it('does not know the session until the SDK says, and loads nothing before it is followed', () => {
    const load = vi.fn(() => Promise.resolve(fakeIdentity().auth));

    const session = createSession(load);

    expect(session.state()).toEqual({ status: 'unknown' });
    expect(session.signedInUser()).toBeUndefined();
    expect(load).not.toHaveBeenCalled();
  });

  it('follows the person signed in, and no one, as the SDK says', async () => {
    const { session, identity } = await following();
    const person = fakeUser({ emailVerified: false });

    identity.emit(person);
    expect(session.state()).toEqual({ status: 'signed-in', emailVerified: false, expired: false });
    expect(session.signedInUser()).toBe(person);

    identity.emit(null);
    expect(session.state()).toEqual({ status: 'signed-out' });
    expect(session.signedInUser()).toBeUndefined();
  });

  // D-ACCSYNCFAIL: a change of ACC-1 that did not reach the account waits for that account alone.
  it('names the account signed in by its uid, and none while no one is', async () => {
    const { session, identity } = await following();
    expect(session.accountId()).toBeUndefined();

    identity.emit(fakeUser({ uid: 'uid-a' }));
    expect(session.accountId()).toBe('uid-a');

    identity.emit(null);
    expect(session.accountId()).toBeUndefined();
  });

  it('tells its listeners of each change, and only of a change', async () => {
    const { session, identity } = await following();
    const listener = vi.fn();
    const unsubscribe = session.subscribe(listener);
    const person = fakeUser();

    identity.emit(person);
    const signedIn = session.state();
    // A new token of the same person, as the SDK gives every hour, changes nothing on screen.
    identity.emit(person);
    expect(session.state()).toBe(signedIn);
    expect(listener).toHaveBeenCalledOnce();

    unsubscribe();
    identity.emit(null);
    expect(listener).toHaveBeenCalledOnce();
  });

  describe('when the API refuses the session (c15)', () => {
    it('marks it expired, once, while the same person is signed in', async () => {
      const { session, identity } = await following();
      const person = fakeUser();
      identity.emit(person);
      const listener = vi.fn();
      session.subscribe(listener);

      session.expire(person);
      session.expire(person);

      expect(session.state()).toEqual({ status: 'signed-in', emailVerified: true, expired: true });
      expect(listener).toHaveBeenCalledOnce();
    });

    // The SDK goes on giving tokens to an account that the API no longer accepts, such as one
    // deleted here: only signing in again, as c15 asks, can end it.
    it('keeps it expired when the SDK gives the same person a new token', async () => {
      const { session, identity } = await following();
      const person = fakeUser();
      identity.emit(person);

      session.expire(person);
      identity.emit(person);

      expect(session.state()).toMatchObject({ status: 'signed-in', expired: true });
    });

    it('starts afresh when the person signs out, or someone else signs in', async () => {
      const { session, identity } = await following();
      const first = fakeUser();
      identity.emit(first);
      session.expire(first);

      identity.emit(fakeUser());
      expect(session.state()).toMatchObject({ status: 'signed-in', expired: false });

      identity.emit(null);
      expect(session.state()).toEqual({ status: 'signed-out' });
    });

    it('leaves alone a session that is not the one the API refused', async () => {
      const { session, identity } = await following();
      const before = fakeUser();
      session.expire(before);
      expect(session.state()).toEqual({ status: 'unknown' });

      identity.emit(fakeUser());
      session.expire(before);

      expect(session.state()).toMatchObject({ status: 'signed-in', expired: false });
    });

    it('does not mark a session while no one is signed in', async () => {
      const { session, identity } = await following();
      const person = fakeUser();
      identity.emit(person);
      identity.emit(null);

      session.expire(person);

      expect(session.state()).toEqual({ status: 'signed-out' });
    });
  });

  describe('when it stops following', () => {
    it('unsubscribes from the SDK', async () => {
      const { identity, stop } = await following();

      stop();

      expect(identity.unsubscribe).toHaveBeenCalledOnce();
      expect(identity.followed()).toBe(false);
    });

    it('subscribes to nothing if the SDK arrives afterwards', async () => {
      const identity = fakeIdentity();
      const session = createSession(() => Promise.resolve(identity.auth));

      session.follow()();
      await settle();

      expect(identity.auth.onIdTokenChanged).not.toHaveBeenCalled();
      expect(session.state()).toEqual({ status: 'unknown' });
    });

    it('ignores a failure that arrives afterwards', async () => {
      const reportError = vi.fn<ReportHandledError>();
      const session = createSession(
        () => Promise.reject(new CodedError(CODES.IDENTITY_SDK_START_FAILED)),
        reportError,
      );

      session.follow()();
      await settle();

      expect(reportError).not.toHaveBeenCalled();
      expect(session.state()).toEqual({ status: 'unknown' });
    });
  });

  // G2 § 15, c1: the sign-in screen signs in through the session, and the API client must find the
  // person at once, for the `GET /me` that follows, even before the SDK tells its listener.
  describe('signing in', () => {
    it('signs in with the email and the password, and has the person when it resolves', async () => {
      const { session, identity } = await following();
      identity.emit(null);
      const person = fakeUser({ emailVerified: false });
      identity.auth.signIn.mockResolvedValueOnce(person);

      const signedIn = await session.signIn('demo@example.com', 'tomate azul lunes cuchara');

      expect(identity.auth.signIn).toHaveBeenCalledExactlyOnceWith(
        'demo@example.com',
        'tomate azul lunes cuchara',
      );
      expect(signedIn).toEqual({ emailVerified: false });
      expect(session.state()).toEqual({
        status: 'signed-in',
        emailVerified: false,
        expired: false,
      });
      expect(session.signedInUser()).toBe(person);
    });

    it('changes the state once when the SDK tells its listener of the same person too', async () => {
      const { session, identity } = await following();
      identity.emit(null);
      const person = fakeUser();
      identity.auth.signIn.mockResolvedValueOnce(person);
      const listener = vi.fn();
      session.subscribe(listener);

      await session.signIn('demo@example.com', 'tomate azul lunes cuchara');
      identity.emit(person);

      expect(listener).toHaveBeenCalledOnce();
    });

    it('rejects with the code of the identity, and stays signed out', async () => {
      const { session, identity, reportError } = await following();
      identity.emit(null);
      identity.auth.signIn.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_CREDENTIALS_REJECTED),
      );

      await expect(session.signIn('demo@example.com', 'wrong')).rejects.toMatchObject({
        code: CODES.IDENTITY_CREDENTIALS_REJECTED,
      });
      expect(session.state()).toEqual({ status: 'signed-out' });
      expect(session.signedInUser()).toBeUndefined();
      // The screen decides what is a bug: the session reports nothing of a sign-in.
      expect(reportError).not.toHaveBeenCalled();
    });

    it('rejects with IDENTITY_SDK_UNAVAILABLE when the SDK never arrives', async () => {
      const session = createSession(() =>
        Promise.reject(new CodedError(CODES.IDENTITY_SDK_UNAVAILABLE)),
      );

      await expect(session.signIn('demo@example.com', 'x')).rejects.toMatchObject({
        code: CODES.IDENTITY_SDK_UNAVAILABLE,
      });
    });
  });

  // D-AUTHEXTRA: on this device. The screen that signs out finds the page signed out at once.
  describe('signing out', () => {
    it('signs out on the identity, and is signed out when it resolves', async () => {
      const { session, identity } = await following();
      identity.emit(fakeUser());

      await session.signOut();

      expect(identity.auth.signOut).toHaveBeenCalledOnce();
      expect(session.state()).toEqual({ status: 'signed-out' });
      expect(session.signedInUser()).toBeUndefined();
    });

    it('rejects with the code of the identity, and keeps the person', async () => {
      const { session, identity } = await following();
      const person = fakeUser();
      identity.emit(person);
      identity.auth.signOut.mockRejectedValueOnce(new CodedError(CODES.IDENTITY_SIGN_OUT_FAILED));

      await expect(session.signOut()).rejects.toMatchObject({
        code: CODES.IDENTITY_SIGN_OUT_FAILED,
      });
      expect(session.signedInUser()).toBe(person);
    });
  });

  // G2 § 15, c14: the password again before deleting the account (ADR-0011, «Borrar la cuenta»),
  // through the session and never with the SDK. The same person stays signed in, with a new token.
  describe('checking the password again (c14)', () => {
    const PASSWORD = 'tomate azul lunes cuchara';

    it('checks the password through the identity, and keeps the same person signed in', async () => {
      const { session, identity } = await following();
      const person = fakeUser();
      identity.emit(person);

      await session.reauthenticate(PASSWORD);

      expect(identity.auth.reauthenticate).toHaveBeenCalledExactlyOnceWith(PASSWORD);
      expect(session.signedInUser()).toBe(person);
      expect(session.state()).toEqual({ status: 'signed-in', emailVerified: true, expired: false });
    });

    it('keeps a refused session refused: checking the password is no new sign-in', async () => {
      const { session, identity } = await following();
      const person = fakeUser();
      identity.emit(person);
      session.expire(person);

      await session.reauthenticate(PASSWORD);

      expect(session.state()).toMatchObject({ status: 'signed-in', expired: true });
    });

    it('rejects with the code of the identity, and reports nothing', async () => {
      const { session, identity, reportError } = await following();
      const person = fakeUser();
      identity.emit(person);
      identity.auth.reauthenticate.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_CREDENTIALS_REJECTED),
      );

      await expect(session.reauthenticate(PASSWORD)).rejects.toMatchObject({
        code: CODES.IDENTITY_CREDENTIALS_REJECTED,
      });
      expect(session.signedInUser()).toBe(person);
      expect(reportError).not.toHaveBeenCalled();
    });

    // The SDK checks the `User` it had when it started, and gives it back even if the person signed
    // out meanwhile: seeing it again would sign the page back in.
    it('stays signed out when the person signs out while the SDK checks the password', async () => {
      const { session, identity } = await following();
      const person = fakeUser();
      identity.emit(person);
      let finish: () => void = () => undefined;
      identity.auth.reauthenticate.mockReturnValueOnce(
        new Promise((resolve) => {
          finish = () => {
            resolve(person);
          };
        }),
      );
      const checking = session.reauthenticate(PASSWORD);

      await session.signOut();
      finish();

      await expect(checking).rejects.toMatchObject({ code: CODES.IDENTITY_SESSION_ENDED });
      expect(session.state()).toEqual({ status: 'signed-out' });
    });

    it('rejects with IDENTITY_SDK_UNAVAILABLE when the SDK never arrives', async () => {
      const session = createSession(() =>
        Promise.reject(new CodedError(CODES.IDENTITY_SDK_UNAVAILABLE)),
      );

      await expect(session.reauthenticate(PASSWORD)).rejects.toMatchObject({
        code: CODES.IDENTITY_SDK_UNAVAILABLE,
      });
    });
  });

  // G2 § 15, c7: «Reenviar el correo» and «Ya lo verifiqué», through the session and never with the
  // SDK. The new ID token is taken here, and not by the API client, whose type cannot force one.
  describe('verifying the email (c7)', () => {
    it('sends the verification email through the identity', async () => {
      const { session, identity } = await following();
      identity.emit(fakeUser({ emailVerified: false }));

      await session.sendEmailVerification();

      expect(identity.auth.sendEmailVerification).toHaveBeenCalledOnce();
    });

    it('reads the person again, and follows whether the email is verified now', async () => {
      const { session, identity } = await following();
      const person = fakeUser({ emailVerified: false });
      identity.emit(person);
      // The link of the email was opened: the SDK reads the same `User` again, in place.
      person.emailVerified = true;

      const read = await session.refreshEmailVerification();

      expect(identity.auth.refreshUser).toHaveBeenCalledOnce();
      expect(read).toEqual({ emailVerified: true });
      expect(session.state()).toEqual({ status: 'signed-in', emailVerified: true, expired: false });
    });

    // A refused session stays refused: reading the same person again is no new sign-in (T10.5).
    it('keeps a refused session refused when it reads the person again', async () => {
      const { session, identity } = await following();
      const person = fakeUser({ emailVerified: false });
      identity.emit(person);
      session.expire(person);

      await session.refreshEmailVerification();

      expect(session.state()).toMatchObject({ status: 'signed-in', expired: true });
    });

    // The SDK reads the `User` it had when it started, and gives it back even if the person signed
    // out meanwhile: seeing it again would sign the page in behind the person's back.
    it('stays signed out when the person signs out while the SDK reads them again', async () => {
      const { session, identity } = await following();
      const person = fakeUser({ emailVerified: false });
      identity.emit(person);
      let finish: () => void = () => undefined;
      identity.auth.refreshUser.mockReturnValueOnce(
        new Promise((resolve) => {
          finish = () => {
            person.emailVerified = true;
            resolve(person);
          };
        }),
      );
      const reading = session.refreshEmailVerification();

      await session.signOut();
      finish();

      await expect(reading).rejects.toMatchObject({ code: CODES.IDENTITY_SESSION_ENDED });
      expect(session.state()).toEqual({ status: 'signed-out' });
      expect(session.signedInUser()).toBeUndefined();
      expect(session.email()).toBe('');
    });

    it('rejects with the code of the identity, and reports nothing', async () => {
      const { session, identity, reportError } = await following();
      identity.emit(fakeUser({ emailVerified: false }));
      identity.auth.sendEmailVerification.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_VERIFICATION_THROTTLED),
      );
      identity.auth.refreshUser.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_NETWORK_FAILED),
      );

      await expect(session.sendEmailVerification()).rejects.toMatchObject({
        code: CODES.IDENTITY_VERIFICATION_THROTTLED,
      });
      await expect(session.refreshEmailVerification()).rejects.toMatchObject({
        code: CODES.IDENTITY_NETWORK_FAILED,
      });
      expect(reportError).not.toHaveBeenCalled();
    });

    // The email is shown on c7, and only there: nothing else of the session holds it.
    it('gives the email of the person signed in, and none once they sign out', async () => {
      const { session, identity } = await following();
      expect(session.email()).toBe('');

      identity.emit(fakeUser());
      expect(session.email()).toBe(FAKE_EMAIL);
      expect(JSON.stringify(session.state())).not.toContain(FAKE_EMAIL);

      identity.emit(null);
      expect(session.email()).toBe('');
    });
  });

  // D-EMAILPAGE: the link of the email is followed on the page of Google, and the person comes back to
  // a new load of the page. The SDK reads them as verified then, while the ID token that it keeps
  // still says that they are not, and the API would refuse it (ADR-0011).
  describe('when the ID token is behind the person', () => {
    it('takes a new token before it says that anyone is signed in', async () => {
      const { session, identity } = await following();
      const person = fakeUser();
      const renewal = deferred<IdentityUser>();
      identity.auth.refreshUser.mockReturnValueOnce(renewal.promise);

      identity.emit(person, true);
      // The SDK tells its listener again when it reads the person, with the same token.
      identity.emit(person, true);
      await settle();
      expect(session.state()).toEqual({ status: 'unknown' });
      expect(session.signedInUser()).toBeUndefined();

      renewal.resolve(person);
      await settle();
      expect(session.state()).toEqual({ status: 'signed-in', emailVerified: true, expired: false });
      expect(session.signedInUser()).toBe(person);
      expect(identity.auth.refreshUser).toHaveBeenCalledOnce();
    });

    // c7 is open and the SDK learns of the verification without it, as from another tab.
    it('keeps a person signed in as not verified until the new token arrives', async () => {
      const { session, identity } = await following();
      const person = fakeUser({ emailVerified: false });
      identity.emit(person);
      const renewal = deferred<IdentityUser>();
      identity.auth.refreshUser.mockReturnValueOnce(renewal.promise);

      person.emailVerified = true;
      identity.emit(person, true);
      expect(session.state()).toMatchObject({ status: 'signed-in', emailVerified: false });

      renewal.resolve(person);
      await settle();
      expect(session.state()).toMatchObject({ status: 'signed-in', emailVerified: true });
    });

    it('asks for no new token when the token already agrees', async () => {
      const { session, identity } = await following();

      identity.emit(fakeUser());
      await settle();

      expect(session.state()).toMatchObject({ status: 'signed-in', emailVerified: true });
      expect(identity.auth.refreshUser).not.toHaveBeenCalled();
    });

    // As after a failed token on c9: the person keeps the old one, and c7 asks for another with «Ya
    // lo verifiqué». None of the three is a bug.
    it.each([
      CODES.IDENTITY_NETWORK_FAILED,
      CODES.IDENTITY_VERIFICATION_THROTTLED,
      CODES.IDENTITY_SESSION_ENDED,
    ])('leaves the person to c7, and tries once, after %s', async (code) => {
      const { session, identity, reportError } = await following();
      const person = fakeUser();
      identity.auth.refreshUser.mockRejectedValueOnce(new CodedError(code));

      const unverified = { status: 'signed-in', emailVerified: false, expired: false };

      identity.emit(person, true);
      await settle();
      expect(session.state()).toEqual(unverified);
      // The SDK tells its listener of the same old token again: that asks for no other.
      identity.emit(person, true);
      await settle();
      expect(session.state()).toEqual(unverified);
      expect(identity.auth.refreshUser).toHaveBeenCalledOnce();
      expect(reportError).not.toHaveBeenCalled();

      // «Ya lo verifiqué».
      await expect(session.refreshEmailVerification()).resolves.toEqual({ emailVerified: true });
      expect(session.state()).toMatchObject({ status: 'signed-in', emailVerified: true });
    });

    it('reports any other failure with its code alone', async () => {
      const { session, identity, reportError } = await following();
      identity.auth.refreshUser.mockRejectedValueOnce(new Error(`Firebase: ${FAKE_EMAIL}`));

      identity.emit(fakeUser(), true);
      await settle();

      expect(session.state()).toMatchObject({ status: 'signed-in', emailVerified: false });
      expect(reportError).toHaveBeenCalledOnce();
      const [reported] = reportError.mock.calls[0] ?? [];
      expect(reported?.message).toBe(CODES.IDENTITY_VERIFICATION_FAILED);
      expect(reported?.cause).toBeUndefined();
    });

    // The SDK signs out on its own when the session ended elsewhere (`_logoutIfInvalidated`).
    it('is signed out when the session ends while it takes the new token', async () => {
      const { session, identity } = await following();
      const renewal = deferred<IdentityUser>();
      identity.auth.refreshUser.mockReturnValueOnce(renewal.promise);
      identity.emit(fakeUser(), true);

      identity.emit(null);
      renewal.reject(new CodedError(CODES.IDENTITY_SESSION_ENDED));
      await settle();

      expect(session.state()).toEqual({ status: 'signed-out' });
      expect(session.signedInUser()).toBeUndefined();
    });

    it('stays with whoever signs in while the new token of someone else is on its way', async () => {
      const { session, identity } = await following();
      const before = fakeUser({ uid: 'uid-a' });
      const renewal = deferred<IdentityUser>();
      identity.auth.refreshUser.mockReturnValueOnce(renewal.promise);
      identity.emit(before, true);

      const now = fakeUser({ uid: 'uid-b', emailVerified: false });
      identity.emit(now);
      renewal.resolve(before);
      await settle();

      expect(session.accountId()).toBe('uid-b');
      expect(session.signedInUser()).toBe(now);
      expect(session.state()).toMatchObject({ status: 'signed-in', emailVerified: false });
    });

    // As when React mounts the page again: the SDK tells the new listener of the person at once.
    it('asks for one token when it stops and follows again while the token is on its way', async () => {
      const { session, identity, stop } = await following();
      const person = fakeUser();
      const renewal = deferred<IdentityUser>();
      identity.auth.refreshUser.mockReturnValueOnce(renewal.promise);
      identity.emit(person, true);

      stop();
      session.follow();
      await settle();
      identity.emit(person, true);
      await settle();
      expect(session.state()).toEqual({ status: 'unknown' });

      renewal.resolve(person);
      await settle();
      expect(session.state()).toMatchObject({ status: 'signed-in', emailVerified: true });
      expect(identity.auth.refreshUser).toHaveBeenCalledOnce();
    });

    // «Ya lo verifiqué» reads the person and only then takes the token, and the SDK tells its
    // listener in between: that must not ask for a second token.
    it('leaves the new token to «Ya lo verifiqué» while it runs', async () => {
      const { session, identity } = await following();
      const person = fakeUser({ emailVerified: false });
      identity.emit(person);
      identity.auth.refreshUser.mockImplementationOnce(async () => {
        person.emailVerified = true;
        identity.emit(person, true);
        await settle();
        return person;
      });

      await expect(session.refreshEmailVerification()).resolves.toEqual({ emailVerified: true });

      expect(identity.auth.refreshUser).toHaveBeenCalledOnce();
      expect(session.state()).toMatchObject({ status: 'signed-in', emailVerified: true });
    });
  });

  // G2 § 15, c8 and c9 (D-AUTHEXTRA): the screens reset the password through the session, never
  // with the SDK. None of it needs anyone signed in, and none of it changes who is.
  describe('resetting the password (c8 and c9)', () => {
    const CODE = 'oob-code-sentinel-5a4b3c';
    const NEW_PASSWORD = 'tomate azul lunes cuchara';

    it('asks the identity for the link, with no one signed in', async () => {
      const { session, identity } = await following();
      identity.emit(null);

      await session.sendPasswordResetEmail(FAKE_EMAIL);

      expect(identity.auth.sendPasswordResetEmail).toHaveBeenCalledExactlyOnceWith(FAKE_EMAIL);
      expect(session.state()).toEqual({ status: 'signed-out' });
    });

    it('checks the code of the link, and gives the email of its account', async () => {
      const { session, identity } = await following();
      identity.auth.checkPasswordResetCode.mockResolvedValueOnce(FAKE_EMAIL);

      await expect(session.checkPasswordResetCode(CODE)).resolves.toBe(FAKE_EMAIL);
      expect(identity.auth.checkPasswordResetCode).toHaveBeenCalledExactlyOnceWith(CODE);
    });

    it('sets the new password with the code, and leaves the session as it was', async () => {
      const { session, identity } = await following();
      const person = fakeUser();
      identity.emit(person);

      await session.confirmPasswordReset(CODE, NEW_PASSWORD);

      expect(identity.auth.confirmPasswordReset).toHaveBeenCalledExactlyOnceWith(
        CODE,
        NEW_PASSWORD,
      );
      expect(session.signedInUser()).toBe(person);
    });

    it('rejects with the code of the identity, and reports nothing', async () => {
      const { session, identity, reportError } = await following();
      identity.auth.sendPasswordResetEmail.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_RESET_THROTTLED),
      );
      identity.auth.checkPasswordResetCode.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_ACTION_CODE_REJECTED),
      );
      identity.auth.confirmPasswordReset.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_PASSWORD_REJECTED),
      );

      await expect(session.sendPasswordResetEmail(FAKE_EMAIL)).rejects.toMatchObject({
        code: CODES.IDENTITY_RESET_THROTTLED,
      });
      await expect(session.checkPasswordResetCode(CODE)).rejects.toMatchObject({
        code: CODES.IDENTITY_ACTION_CODE_REJECTED,
      });
      await expect(session.confirmPasswordReset(CODE, NEW_PASSWORD)).rejects.toMatchObject({
        code: CODES.IDENTITY_PASSWORD_REJECTED,
      });
      expect(reportError).not.toHaveBeenCalled();
    });

    it('rejects with IDENTITY_SDK_UNAVAILABLE when the SDK never arrives', async () => {
      const session = createSession(() =>
        Promise.reject(new CodedError(CODES.IDENTITY_SDK_UNAVAILABLE)),
      );

      await expect(session.sendPasswordResetEmail(FAKE_EMAIL)).rejects.toMatchObject({
        code: CODES.IDENTITY_SDK_UNAVAILABLE,
      });
      await expect(session.checkPasswordResetCode(CODE)).rejects.toMatchObject({
        code: CODES.IDENTITY_SDK_UNAVAILABLE,
      });
      await expect(session.confirmPasswordReset(CODE, NEW_PASSWORD)).rejects.toMatchObject({
        code: CODES.IDENTITY_SDK_UNAVAILABLE,
      });
    });
  });

  // G2 § 15, c9: the link of the verification email, through the session, never with the SDK. It
  // needs no one signed in; who is signed in gets the new token from `refreshEmailVerification`.
  describe('applying the code of a link to verify the email (c9)', () => {
    const CODE = 'oob-code-sentinel-5a4b3c';

    it('asks the identity to apply the code, with no one signed in', async () => {
      const { session, identity } = await following();
      identity.emit(null);

      await session.applyVerificationCode(CODE);

      expect(identity.auth.applyVerificationCode).toHaveBeenCalledExactlyOnceWith(CODE);
      expect(session.state()).toEqual({ status: 'signed-out' });
    });

    // The token of the person signed in still says that the email is not verified: only the screen
    // decides when to ask for a new one, once it knows who is signed in.
    it('leaves the session of the person signed in as it was', async () => {
      const { session, identity } = await following();
      const person = fakeUser({ emailVerified: false });
      identity.emit(person);

      await session.applyVerificationCode(CODE);

      expect(session.state()).toEqual({
        status: 'signed-in',
        emailVerified: false,
        expired: false,
      });
      expect(identity.auth.refreshUser).not.toHaveBeenCalled();
      expect(person.getIdToken).not.toHaveBeenCalled();
    });

    it('rejects with the code of the identity, and reports nothing', async () => {
      const { session, identity, reportError } = await following();
      identity.auth.applyVerificationCode.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_ACTION_CODE_REJECTED),
      );

      await expect(session.applyVerificationCode(CODE)).rejects.toMatchObject({
        code: CODES.IDENTITY_ACTION_CODE_REJECTED,
      });
      expect(reportError).not.toHaveBeenCalled();
    });

    it('rejects with IDENTITY_SDK_UNAVAILABLE when the SDK never arrives', async () => {
      const session = createSession(() =>
        Promise.reject(new CodedError(CODES.IDENTITY_SDK_UNAVAILABLE)),
      );

      await expect(session.applyVerificationCode(CODE)).rejects.toMatchObject({
        code: CODES.IDENTITY_SDK_UNAVAILABLE,
      });
    });
  });

  // What the next page load knows before the SDK arrives (ADR-0011).
  describe('the mark that it leaves on the device', () => {
    afterEach(() => {
      vi.restoreAllMocks();
      window.localStorage.clear();
    });

    it('is there while someone is signed in, and goes when the SDK says that no one is', async () => {
      const { identity } = await following();

      identity.emit(fakeUser({ emailVerified: false }));
      expect(mayBeSignedIn()).toBe(true);

      identity.emit(null);
      expect(mayBeSignedIn()).toBe(false);
    });

    it('comes with the sign-in and goes with the sign-out, before the SDK tells its listener', async () => {
      const { session } = await following();

      await session.signIn(FAKE_EMAIL, 'a password');
      expect(mayBeSignedIn()).toBe(true);

      await session.signOut();
      expect(mayBeSignedIn()).toBe(false);
    });

    it('stays when the SDK never arrived, which says nothing of the session', async () => {
      keepSignedInMark(true);
      const session = createSession(() =>
        Promise.reject(new CodedError(CODES.IDENTITY_SDK_UNAVAILABLE)),
      );

      session.follow();
      await settle();

      expect(session.state()).toEqual({ status: 'signed-out' });
      expect(mayBeSignedIn()).toBe(true);
    });

    it('decides whether the SDK waits for the page to load', async () => {
      vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive');
      const load = vi.fn(() => Promise.resolve(fakeIdentity().auth));

      keepSignedInMark(true);
      createSession(load).follow();
      await settle();
      expect(load).toHaveBeenCalledOnce();

      keepSignedInMark(false);
      createSession(load).follow();
      await settle();
      expect(load).toHaveBeenCalledOnce();

      window.dispatchEvent(new Event('load'));
      await settle();
      expect(load).toHaveBeenCalledTimes(2);
    });
  });

  describe('without the SDK', () => {
    // No network, as on a train: the page goes on without a session, and that is no bug.
    it('is signed out and reports nothing when the SDK never arrived', async () => {
      const reportError = vi.fn<ReportHandledError>();
      const session = createSession(
        () => Promise.reject(new CodedError(CODES.IDENTITY_SDK_UNAVAILABLE)),
        reportError,
      );

      session.follow();
      await settle();

      expect(session.state()).toEqual({ status: 'signed-out' });
      expect(reportError).not.toHaveBeenCalled();
    });

    // The SDK refused the settings of the build: a bug, which Sentry receives as its code alone.
    it('is signed out and reports the failure to start, with its code and nothing else', async () => {
      const reportError = vi.fn<ReportHandledError>();
      const session = createSession(
        () => Promise.reject(new CodedError(CODES.IDENTITY_SDK_START_FAILED)),
        reportError,
      );

      session.follow();
      await settle();

      expect(session.state()).toEqual({ status: 'signed-out' });
      expect(reportError).toHaveBeenCalledOnce();
      const [reported] = reportError.mock.calls[0] ?? [];
      expect(reported).toBeInstanceOf(CodedError);
      expect(reported?.message).toBe(CODES.IDENTITY_SDK_START_FAILED);
      expect(reported?.cause).toBeUndefined();
    });

    it('is signed out without a reporter too, as in a build without Sentry', async () => {
      const session = createSession(() =>
        Promise.reject(new CodedError(CODES.IDENTITY_SDK_START_FAILED)),
      );

      session.follow();
      await settle();

      expect(session.state()).toEqual({ status: 'signed-out' });
    });
  });
});
