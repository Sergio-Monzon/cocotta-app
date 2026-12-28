import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Router, Switch } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { EmailActionContainer } from '../../../src/features/email-action/email-action-container';
import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession } from '../../../src/shared/session/session';
import { SessionProvider } from '../../../src/shared/session/session-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';
import { fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

const CODE = 'oob-code-sentinel-5a4b3c';
/** Part of «Hecho: tu correo está verificado.», whose prefix `Status` writes apart. */
const VERIFIED = 'tu correo está verificado';

/**
 * The account, as `GET /me` gives it (ADR-0011): with the question of onboarding answered, unless
 * the test says otherwise.
 */
function account(onboardingAnswer: 'gusto' | null = 'gusto') {
  return {
    alias: 'nueva',
    emailVerified: true,
    timeZone: 'Europe/Madrid',
    pendingTimeZone: null,
    onboardingAnswer,
    aliasChange: { allowed: false, firstAllowedOn: '2027-01-03' },
    accessibility: null,
    avatar: { kind: 'initial' },
  };
}

/**
 * c9 with a link to verify the email, as `EmailLinkRoute` hands it over, in `StrictMode`, as
 * `main.tsx` renders the page, with an API that answers `GET /me` as `me` says. The test decides
 * what the identity answers before it opens, and then who is signed in, with `identity.emit`:
 * until then, the page does not know.
 */
async function openLink(
  prepare: (identity: ReturnType<typeof fakeIdentity>) => void = () => undefined,
  me: () => Promise<Response> = () => Promise.resolve(Response.json(account())),
) {
  const fetch = vi.fn<(request: Request) => Promise<Response>>(me);
  vi.stubGlobal('fetch', fetch);
  const identity = fakeIdentity();
  prepare(identity);
  const session = createSession(() => Promise.resolve(identity.auth));
  const client = createApiClient('http://api.test', session);
  const reportError = vi.fn<ReportHandledError>();
  const location = memoryLocation({ path: '/auth/action', record: true });
  render(
    <StrictMode>
      <AppIntlProvider>
        <SessionProvider session={session}>
          <Router hook={location.hook}>
            <ScreenFocus>
              <Switch>
                <Route path="/auth/action">
                  <EmailActionContainer
                    link={{ mode: 'verifyEmail', code: CODE }}
                    client={client}
                    reportError={reportError}
                  />
                </Route>
                <Route path="/">
                  <p>Home</p>
                </Route>
                <Route path="/onboarding">
                  <p>Onboarding</p>
                </Route>
                <Route path="/sign-in">
                  <p>Sign-in screen</p>
                </Route>
              </Switch>
            </ScreenFocus>
          </Router>
        </SessionProvider>
      </AppIntlProvider>
    </StrictMode>,
  );
  await act(settle);
  return { identity, session, location, reportError, fetch };
}

/** Says who is signed in, as the SDK does once it has read the session, and lets the page answer. */
async function signedIn(
  identity: ReturnType<typeof fakeIdentity>,
  person: ReturnType<typeof fakeUser> | null,
) {
  await act(async () => {
    identity.emit(person);
    await settle();
  });
}

/**
 * A person signed in whose email is not verified yet, whom reading again with a new token finds
 * verified, as the SDK reads its `User` in place once the code is applied.
 */
function unverifiedPerson(identity: ReturnType<typeof fakeIdentity>) {
  const person = fakeUser({ emailVerified: false });
  identity.auth.refreshUser.mockImplementation(() => {
    person.emailVerified = true;
    return Promise.resolve(person);
  });
  return person;
}

/** A promise that the test settles when it wants, as an answer that takes its time. */
function later<T>() {
  let settleWith: { resolve: (value: T) => void; reject: (failure: Error) => void } = {
    resolve: () => undefined,
    reject: () => undefined,
  };
  const promise = new Promise<T>((resolve, reject) => {
    settleWith = { resolve, reject };
  });
  return { promise, ...settleWith };
}

function title() {
  return screen.getByRole('heading', { level: 1 });
}

/** The one error reported, which must be a code and nothing else. */
function reportedCode(reportError: ReturnType<typeof vi.fn<ReportHandledError>>): string {
  expect(reportError).toHaveBeenCalledOnce();
  const [error] = reportError.mock.calls[0] ?? [];
  expect(error).toBeInstanceOf(CodedError);
  expect(error?.cause).toBeUndefined();
  expect(JSON.stringify(error, Object.getOwnPropertyNames(error))).not.toContain(CODE);
  return error?.message ?? '';
}

// G2 § 15, c9 and «El recorrido»: the link of the verification email applies its code, says that
// the email is verified, and «Continuar» leads home with a session, or to c1 without one. The
// person signed in here gets the new token first, so that the API reads it (ADR-0011).
describe('c9 with a link to verify the email', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('says that it checks the link, under «Verificar el correo», and applies the code once', async () => {
    const answer = later<undefined>();
    const { identity } = await openLink((id) => {
      id.auth.applyVerificationCode.mockReturnValueOnce(answer.promise);
    });

    expect(title().textContent).toBe('Verificar el correo');
    expect(document.activeElement).toBe(title());
    expect(screen.getByText('comprobando el enlace…', { exact: false })).toBeDefined();
    expect(identity.auth.applyVerificationCode).toHaveBeenCalledExactlyOnceWith(CODE);
  });

  describe('with no one signed in here', () => {
    it('says that the email is verified, and asks for no token', async () => {
      const { identity, reportError } = await openLink();

      await signedIn(identity, null);

      await screen.findByText(VERIFIED, { exact: false });
      expect(title().textContent).toBe('Verificar el correo');
      expect(document.activeElement).toBe(title());
      expect(identity.auth.refreshUser).not.toHaveBeenCalled();
      expect(reportError).not.toHaveBeenCalled();
    });

    // `verificar.continuar`: to c1, if this browser has no session, with nothing asked of the API.
    it('leads to c1 with «Continuar», in place of c9 in the history', async () => {
      const { identity, location, fetch } = await openLink();
      await signedIn(identity, null);

      fireEvent.click(await screen.findByRole('button', { name: 'Continuar' }));

      expect(await screen.findByText('Sign-in screen')).toBeDefined();
      expect(location.history).toEqual(['/sign-in']);
      expect(fetch).not.toHaveBeenCalled();
    });
  });

  describe('with a session in this browser', () => {
    // The SDK reads the session from IndexedDB, and the person from Identity Platform, while the
    // code is applied, so the page may not know yet who is signed in when the code is used.
    it('keeps checking until the page knows the session', async () => {
      const { identity } = await openLink();
      await act(settle);

      expect(identity.auth.applyVerificationCode).toHaveBeenCalledOnce();
      expect(screen.getByText('comprobando el enlace…', { exact: false })).toBeDefined();
      expect(screen.queryByText(VERIFIED, { exact: false })).toBeNull();
      expect(identity.auth.refreshUser).not.toHaveBeenCalled();

      await signedIn(identity, unverifiedPerson(identity));

      await screen.findByText(VERIFIED, { exact: false });
      expect(identity.auth.refreshUser).toHaveBeenCalledOnce();
    });

    it('gives the person the new token before it says that the email is verified', async () => {
      const refreshed = later<ReturnType<typeof fakeUser>>();
      const { identity, session } = await openLink();
      const person = fakeUser({ emailVerified: false });
      identity.auth.refreshUser.mockReturnValueOnce(refreshed.promise);

      await signedIn(identity, person);

      expect(identity.auth.refreshUser).toHaveBeenCalledOnce();
      expect(screen.queryByText(VERIFIED, { exact: false })).toBeNull();
      expect(screen.getByText('comprobando el enlace…', { exact: false })).toBeDefined();

      await act(async () => {
        person.emailVerified = true;
        refreshed.resolve(person);
        await settle();
      });

      expect(screen.getByText(VERIFIED, { exact: false })).toBeDefined();
      expect(session.state()).toEqual({ status: 'signed-in', emailVerified: true, expired: false });
    });

    // No gate takes the person away from c9 while its session turns verified (ADR-0012).
    it('holds its route while the session turns verified, and leads home with «Continuar»', async () => {
      const { identity, location, reportError } = await openLink();

      await signedIn(identity, unverifiedPerson(identity));

      await screen.findByText(VERIFIED, { exact: false });
      expect(location.history).toEqual(['/auth/action']);
      expect(reportError).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

      expect(await screen.findByText('Home')).toBeDefined();
      expect(location.history).toEqual(['/']);
    });

    // G2 § 15, «El recorrido», and D-ONBOARDING: 17a, if the question has no answer yet, which the
    // API says when «Continuar» is pressed.
    it('leads to 17a with «Continuar» when the question of onboarding has no answer', async () => {
      const { identity, location, fetch, reportError } = await openLink(undefined, () =>
        Promise.resolve(Response.json(account(null))),
      );
      await signedIn(identity, unverifiedPerson(identity));
      await screen.findByText(VERIFIED, { exact: false });
      expect(fetch).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

      expect(await screen.findByText('Onboarding')).toBeDefined();
      expect(location.history).toEqual(['/onboarding']);
      expect(fetch).toHaveBeenCalledOnce();
      expect(fetch.mock.calls[0]?.[0].url).toBe('http://api.test/me');
      expect(reportError).not.toHaveBeenCalled();
    });

    it('makes «Continuar» inactive while it asks, and asks once on a second press', async () => {
      const answer = later<Response>();
      const { identity, fetch } = await openLink(undefined, () => answer.promise);
      await signedIn(identity, unverifiedPerson(identity));
      await screen.findByText(VERIFIED, { exact: false });

      fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
      fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
      await act(settle);

      expect(screen.getByRole('button', { name: 'Continuar' }).getAttribute('aria-disabled')).toBe(
        'true',
      );
      expect(fetch).toHaveBeenCalledOnce();
      await act(async () => {
        answer.resolve(Response.json(account(null)));
        await settle();
      });
      expect(await screen.findByText('Onboarding')).toBeDefined();
    });

    // The question comes again on the next sign-in (D-ONBOARDING), so home is no loss.
    it('leads home when the API cannot say, and reports nothing', async () => {
      const { identity, location, reportError } = await openLink(undefined, () =>
        Promise.reject(new TypeError('Failed to fetch')),
      );
      await signedIn(identity, unverifiedPerson(identity));
      await screen.findByText(VERIFIED, { exact: false });

      fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

      expect(await screen.findByText('Home')).toBeDefined();
      expect(location.history).toEqual(['/']);
      expect(reportError).not.toHaveBeenCalled();
    });

    it('leads home when the API answers outside the contract, and reports it by its code', async () => {
      const { identity, location, reportError } = await openLink(undefined, () =>
        Promise.resolve(Response.json({ alias: 'nueva' })),
      );
      await signedIn(identity, unverifiedPerson(identity));
      await screen.findByText(VERIFIED, { exact: false });

      fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

      expect(await screen.findByText('Home')).toBeDefined();
      expect(location.history).toEqual(['/']);
      expect(reportedCode(reportError)).toBe(CODES.API_CONTRACT_MISMATCH);
    });

    it('asks for the new token of a person already verified too', async () => {
      const { identity } = await openLink();

      await signedIn(identity, fakeUser({ emailVerified: true }));

      await screen.findByText(VERIFIED, { exact: false });
      expect(identity.auth.refreshUser).toHaveBeenCalledOnce();
    });

    // As on c7: the session ended elsewhere, as by «Cerrar sesión» in another tab, and that is no
    // bug. The code was used, so the email is verified, and «Continuar» now leads to c1.
    it('says that the email is verified when the session ended meanwhile, and reports nothing', async () => {
      const { identity, location, reportError } = await openLink();
      identity.auth.refreshUser.mockImplementationOnce(() => {
        identity.emit(null);
        return Promise.reject(new CodedError(CODES.IDENTITY_SESSION_ENDED));
      });

      await signedIn(identity, fakeUser({ emailVerified: false }));

      await screen.findByText(VERIFIED, { exact: false });
      expect(reportError).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
      expect(await screen.findByText('Sign-in screen')).toBeDefined();
      expect(location.history).toEqual(['/sign-in']);
    });

    it('says that the email is verified when the new token fails, and reports it by its code', async () => {
      const { identity, reportError } = await openLink((id) => {
        id.auth.refreshUser.mockRejectedValueOnce(
          new CodedError(CODES.IDENTITY_VERIFICATION_FAILED),
        );
      });

      await signedIn(identity, fakeUser({ emailVerified: false }));

      await screen.findByText(VERIFIED, { exact: false });
      expect(reportedCode(reportError)).toBe(CODES.IDENTITY_VERIFICATION_FAILED);
    });
  });

  describe('when the link does not verify', () => {
    // `cuenta.enlace.otro`: to c7, for a link to verify the email.
    it('shows the error state of a link that no longer serves, with «Pedir otro enlace» to c7', async () => {
      const { identity, reportError } = await openLink((id) => {
        id.auth.applyVerificationCode.mockRejectedValueOnce(
          new CodedError(CODES.IDENTITY_ACTION_CODE_REJECTED),
        );
      });
      await signedIn(identity, fakeUser({ emailVerified: false }));

      await screen.findByText('este enlace ya no sirve', { exact: false });
      expect(title().textContent).toBe('El enlace del correo');
      expect(screen.getByRole('link', { name: 'Pedir otro enlace' }).getAttribute('href')).toBe(
        '/verify-email',
      );
      expect(screen.queryByRole('button', { name: 'Continuar' })).toBeNull();
      expect(identity.auth.refreshUser).not.toHaveBeenCalled();
      expect(reportError).not.toHaveBeenCalled();
    });

    it('says that it could not check the link without connection', async () => {
      const { reportError } = await openLink((id) => {
        id.auth.applyVerificationCode.mockRejectedValueOnce(
          new CodedError(CODES.IDENTITY_NETWORK_FAILED),
        );
      });

      await screen.findByText('sin conexión', { exact: false });
      expect(title().textContent).toBe('Verificar el correo');
      expect(screen.queryByRole('link', { name: 'Pedir otro enlace' })).toBeNull();
      expect(reportError).not.toHaveBeenCalled();
    });

    it('gives any other failure the error of the server, reported by its code alone', async () => {
      const { reportError } = await openLink((id) => {
        id.auth.applyVerificationCode.mockRejectedValueOnce(
          new CodedError(CODES.IDENTITY_VERIFICATION_CODE_FAILED),
        );
      });

      await screen.findByText('algo ha fallado por nuestra parte', { exact: false });
      expect(reportedCode(reportError)).toBe(CODES.IDENTITY_VERIFICATION_CODE_FAILED);
    });
  });

  // The person left c9 while it waited, as with «Cocotta» in the header.
  describe('once the person has left', () => {
    it('changes nothing when the code is applied', async () => {
      const answer = later<undefined>();
      const { identity, location } = await openLink((id) => {
        id.auth.applyVerificationCode.mockReturnValueOnce(answer.promise);
      });

      act(() => {
        location.navigate('/');
      });
      await act(async () => {
        answer.resolve(undefined);
        await settle();
      });
      await signedIn(identity, fakeUser({ emailVerified: false }));

      expect(screen.getByText('Home')).toBeDefined();
      expect(location.history).toEqual(['/auth/action', '/']);
      expect(identity.auth.refreshUser).not.toHaveBeenCalled();
    });

    it('goes nowhere when the account arrives after the person left', async () => {
      const answer = later<Response>();
      const { identity, location } = await openLink(undefined, () => answer.promise);
      await signedIn(identity, unverifiedPerson(identity));
      await screen.findByText(VERIFIED, { exact: false });
      fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

      act(() => {
        location.navigate('/');
      });
      await act(async () => {
        answer.resolve(Response.json(account(null)));
        await settle();
      });

      expect(screen.getByText('Home')).toBeDefined();
      expect(location.history).toEqual(['/auth/action', '/']);
    });

    it('changes nothing when the new token arrives', async () => {
      const refreshed = later<ReturnType<typeof fakeUser>>();
      const { identity, location } = await openLink();
      const person = fakeUser({ emailVerified: false });
      identity.auth.refreshUser.mockReturnValueOnce(refreshed.promise);
      await signedIn(identity, person);

      act(() => {
        location.navigate('/');
      });
      await act(async () => {
        refreshed.resolve(person);
        await settle();
      });

      expect(screen.getByText('Home')).toBeDefined();
      expect(location.history).toEqual(['/auth/action', '/']);
    });
  });
});
