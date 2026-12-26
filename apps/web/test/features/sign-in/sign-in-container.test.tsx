import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Router, Switch } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { GuestRoute } from '../../../src/app/route-guard';
import {
  ACCOUNT_DELETED_STATE,
  CHECK_COLLECTION_STATE,
  CHECK_RECIPE_STATE,
  SIGNED_OUT_STATE,
  typedEmailState,
} from '../../../src/features/sign-in/return-path';
import { SignInContainer } from '../../../src/features/sign-in/sign-in-container';
import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession, type IdentityUser } from '../../../src/shared/session/session';
import { SessionProvider } from '../../../src/shared/session/session-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';
import { fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

const EMAIL = 'demo@example.com';
const PASSWORD = 'tomate azul lunes cuchara';
const NEUTRAL =
  'Error: el correo o la contraseña no son correctos. Si no recuerdas la contraseña, puedes restablecerla.';

/**
 * The account, as `GET /me` gives it (ADR-0011): with the question of onboarding answered, unless
 * the test says otherwise.
 */
function account(emailVerified = true, onboardingAnswer: 'gusto' | null = 'gusto') {
  return {
    alias: 'demo',
    emailVerified,
    timeZone: 'Europe/Madrid',
    pendingTimeZone: null,
    onboardingAnswer,
    aliasChange: { allowed: true, firstAllowedOn: '2026-12-03' },
    accessibility: null,
    avatar: { kind: 'initial' },
  };
}

/**
 * The sign-in screen at `path`, signed out, as the app has it: on its route, held by the guard of
 * that route, with the session of the page and the API client that signs its requests.
 */
async function openSignIn(path = '/sign-in', answer = () => Response.json(account())) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(answer())),
  );
  const identity = fakeIdentity();
  const session = createSession(() => Promise.resolve(identity.auth));
  const client = createApiClient('http://api.test', session);
  const reportError = vi.fn<ReportHandledError>();
  const location = memoryLocation({ path, record: true });
  render(
    <AppIntlProvider>
      <SessionProvider session={session}>
        <Router hook={location.hook}>
          <ScreenFocus>
            <Switch>
              <Route path="/sign-in">
                <GuestRoute>
                  {(hold) => (
                    <SignInContainer client={client} reportError={reportError} holdRoute={hold} />
                  )}
                </GuestRoute>
              </Route>
              <Route path="/settings">
                <p>Settings</p>
              </Route>
              <Route path="/verify-email">
                <p>Verify</p>
              </Route>
              <Route path="/onboarding">
                <p>Onboarding</p>
              </Route>
              <Route path="/">
                <p>Home</p>
              </Route>
            </Switch>
          </ScreenFocus>
        </Router>
      </SessionProvider>
    </AppIntlProvider>,
  );
  await act(settle);
  act(() => {
    identity.emit(null);
  });
  return { identity, session, location, reportError };
}

/**
 * c1 in the browser's own history, which holds the state that the test gives it, with a stand-in
 * for c8 at its address.
 */
async function openInHistory(state: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(Response.json(account()))),
  );
  window.history.replaceState(state, '', '/sign-in');
  const identity = fakeIdentity();
  const session = createSession(() => Promise.resolve(identity.auth));
  render(
    <AppIntlProvider>
      <SessionProvider session={session}>
        <Router>
          <ScreenFocus>
            <Route path="/sign-in">
              <GuestRoute>
                {(hold) => (
                  <SignInContainer
                    client={createApiClient('http://api.test', session)}
                    holdRoute={hold}
                  />
                )}
              </GuestRoute>
            </Route>
            <Route path="/reset-password">
              <p>Reset password screen</p>
            </Route>
          </ScreenFocus>
        </Router>
      </SessionProvider>
    </AppIntlProvider>,
  );
  await act(settle);
  act(() => {
    identity.emit(null);
  });
  return identity;
}

function emailField() {
  return screen.getByRole('textbox', { name: 'Correo electrónico' });
}

function passwordField() {
  return screen.getByLabelText('Contraseña', { selector: 'input' });
}

function signInButton() {
  return screen.getByRole('button', { name: 'Iniciar sesión' });
}

/** Writes the credentials, and presses «Iniciar sesión» with the focus on it, as a person does. */
function signIn(email = EMAIL, password = PASSWORD) {
  fireEvent.change(emailField(), { target: { value: email } });
  fireEvent.change(passwordField(), { target: { value: password } });
  signInButton().focus();
  fireEvent.click(signInButton());
}

describe('SignInContainer', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // G2 § 15, «El recorrido»: c1 → the home page; or c7 while the email is not verified.
  describe('when it signs in', () => {
    it('signs in with what was written, and goes home in place of the screen', async () => {
      const { identity, location } = await openSignIn();

      signIn();

      await screen.findByText('Home');
      expect(identity.auth.signIn).toHaveBeenCalledExactlyOnceWith(EMAIL, PASSWORD);
      expect(location.history).toEqual(['/']);
    });

    it('goes back to the page that sent the person to sign in', async () => {
      const { location } = await openSignIn('/sign-in?next=%2Fsettings');

      signIn();

      await screen.findByText('Settings');
      expect(location.history).toEqual(['/settings']);
    });

    it('goes home, and never to another site, from a way back that is not a path of the app', async () => {
      const { location } = await openSignIn('/sign-in?next=%2F%2Fevil.example');

      signIn();

      await screen.findByText('Home');
      expect(location.history).toEqual(['/']);
    });

    // D-PASSWORD: c7, the only screen of an account whose email is not verified, before 17a too.
    it('sends an account without its email verified to c7', async () => {
      const { location } = await openSignIn('/sign-in?next=%2Fsettings', () =>
        Response.json(account(false, null)),
      );

      signIn();

      await screen.findByText('Verify');
      expect(location.history).toEqual(['/verify-email']);
    });

    // G2 § 15, «El recorrido», and D-ONBOARDING: the question of 17a, while it has no answer.
    it('sends an account whose question of onboarding has no answer to 17a, in place of c1', async () => {
      const { location } = await openSignIn('/sign-in', () => Response.json(account(true, null)));

      signIn();

      await screen.findByText('Onboarding');
      expect(location.history).toEqual(['/onboarding']);
    });

    it('asks the question of onboarding before the way back, which 17a does not keep', async () => {
      const { location } = await openSignIn('/sign-in?next=%2Fsettings', () =>
        Response.json(account(true, null)),
      );

      signIn();

      await screen.findByText('Onboarding');
      expect(location.history).toEqual(['/onboarding']);
    });
  });

  // G2 § 15, c1: «Info:» when it opens after the person signed out on this device (D-AUTHEXTRA). The
  // signal is the state of the history, as `useSignOut` leaves it, never the address.
  describe('when it opens after the person signed out', () => {
    afterEach(() => {
      window.history.replaceState(null, '', '/');
    });

    it('says «Info: has cerrado la sesión en este dispositivo.»', async () => {
      await openInHistory(SIGNED_OUT_STATE);

      await screen.findByText('has cerrado la sesión', { exact: false });
      expect(screen.getAllByRole('status').map((region) => region.textContent)).toContain(
        'Info: has cerrado la sesión en este dispositivo.',
      );
      expect(window.location.search).toBe('');
    });

    it('says nothing when it opens in any other way', async () => {
      await openInHistory(null);

      await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });
      expect(screen.queryByText('has cerrado la sesión', { exact: false })).toBeNull();
    });

    it('gives its place to the error of a sign-in that fails', async () => {
      const identity = await openInHistory(SIGNED_OUT_STATE);
      await screen.findByText('has cerrado la sesión', { exact: false });
      identity.auth.signIn.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_CREDENTIALS_REJECTED),
      );

      signIn();

      await screen.findByText(NEUTRAL.replace('Error: ', ''), { exact: false });
      expect(screen.queryByText('has cerrado la sesión', { exact: false })).toBeNull();
    });
  });

  // G2 § 15, c1: «Info:» when it opens after the account was deleted (D-DELETE), as after signing
  // out: the state of the history that the deletion leaves, never the address.
  describe('when it opens after the account was deleted', () => {
    afterEach(() => {
      window.history.replaceState(null, '', '/');
    });

    it('says «Info: hemos borrado tu cuenta.», and nothing of signing out', async () => {
      await openInHistory(ACCOUNT_DELETED_STATE);

      await screen.findByText('hemos borrado tu cuenta', { exact: false });
      expect(screen.getAllByRole('status').map((region) => region.textContent)).toContain(
        'Info: hemos borrado tu cuenta.',
      );
      expect(screen.queryByText('has cerrado la sesión', { exact: false })).toBeNull();
      expect(window.location.search).toBe('');
    });

    it('gives its place to the error of a sign-in that fails', async () => {
      const identity = await openInHistory(ACCOUNT_DELETED_STATE);
      await screen.findByText('hemos borrado tu cuenta', { exact: false });
      identity.auth.signIn.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_CREDENTIALS_REJECTED),
      );

      signIn();

      await screen.findByText(NEUTRAL.replace('Error: ', ''), { exact: false });
      expect(screen.queryByText('hemos borrado tu cuenta', { exact: false })).toBeNull();
    });
  });

  // G2 § 15, «Accesibilidad» (WCAG 3.3.7): c8 does not ask again for the email written on c1. It
  // travels in the state of the history of c8, never in its address (ADR-0012).
  describe('with «¿Olvidaste tu contraseña?»', () => {
    afterEach(() => {
      window.history.replaceState(null, '', '/');
    });

    it('opens c8 with the email written, in the state of the history and not in the address', async () => {
      await openInHistory(null);
      await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });
      fireEvent.change(emailField(), { target: { value: EMAIL } });
      fireEvent.change(passwordField(), { target: { value: PASSWORD } });

      fireEvent.click(screen.getByRole('link', { name: '¿Olvidaste tu contraseña?' }));

      await screen.findByText('Reset password screen');
      expect(`${window.location.pathname}${window.location.search}`).toBe('/reset-password');
      expect(window.location.href).not.toContain('demo');
      expect(window.history.state).toEqual(typedEmailState(EMAIL));
      expect(JSON.stringify(window.history.state)).not.toContain(PASSWORD);
    });

    it('opens c8 with nothing in the history when nothing was written', async () => {
      await openInHistory(null);
      await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });

      fireEvent.click(screen.getByRole('link', { name: '¿Olvidaste tu contraseña?' }));

      await screen.findByText('Reset password screen');
      expect(window.history.state).toBeNull();
    });
  });

  // D-SIGNUPAFTER201 (PO, 7/12/2026): c4 created the account and could not sign it in, so it opens c1
  // with the email written there, in the state of the history (ADR-0012), never in the address.
  describe('when it opens with the email written on c4', () => {
    afterEach(() => {
      window.history.replaceState(null, '', '/');
    });

    it('starts the email field with it, and lets it go from the history', async () => {
      await openInHistory(typedEmailState(EMAIL));

      await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });
      expect((emailField() as HTMLInputElement).value).toBe(EMAIL);
      await waitFor(() => {
        expect(window.history.state).toBeNull();
      });
      expect(`${window.location.pathname}${window.location.search}`).toBe('/sign-in');
      expect(screen.queryByText('has cerrado la sesión', { exact: false })).toBeNull();
    });

    // PRESERVE: «¿Olvidaste tu contraseña?» still carries to c8 the email that the field holds.
    it('still carries that email on to c8', async () => {
      await openInHistory(typedEmailState(EMAIL));
      await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });
      await waitFor(() => {
        expect(window.history.state).toBeNull();
      });

      fireEvent.click(screen.getByRole('link', { name: '¿Olvidaste tu contraseña?' }));

      await screen.findByText('Reset password screen');
      expect(window.history.state).toEqual(typedEmailState(EMAIL));
    });
  });

  // Review of T10.6a: the person may leave c1 while it signs in, as with «Cocotta» in the header. The
  // screen that closed must not send them anywhere when the sign-in ends.
  describe('once the screen has closed', () => {
    it('goes nowhere when the sign-in ends after the person left', async () => {
      const { identity, location } = await openSignIn();
      let finish: (user: IdentityUser) => void = () => undefined;
      identity.auth.signIn.mockReturnValueOnce(
        new Promise<IdentityUser>((resolve) => {
          finish = resolve;
        }),
      );
      signIn();
      await screen.findByText('iniciando sesión…', { exact: false });

      act(() => {
        location.navigate('/settings');
      });
      await act(async () => {
        finish(fakeUser());
        await settle();
      });

      expect(screen.getByText('Settings')).toBeDefined();
      expect(location.history).toEqual(['/sign-in', '/settings']);
    });
  });

  // c3: while it sends, «Iniciar sesión» is inactive, and pressing it again sends nothing.
  describe('while it sends', () => {
    it('says that it is signing in, and sends nothing on a second press', async () => {
      const { identity } = await openSignIn();
      identity.auth.signIn.mockReturnValueOnce(new Promise<IdentityUser>(() => undefined));

      signIn();
      await screen.findByText('iniciando sesión…', { exact: false });
      fireEvent.click(signInButton());
      fireEvent.submit(emailField().closest('form') as HTMLFormElement);
      // A second sign-in would reach the SDK only after the loader answers it.
      await act(settle);

      expect(identity.auth.signIn).toHaveBeenCalledOnce();
      expect(signInButton().getAttribute('aria-disabled')).toBe('true');
    });
  });

  // c2 and c3: the error goes above the button, what was written stays, and the focus too (G2 § 15,
  // «Accesibilidad»: the errors of the form do not move it).
  describe('when it cannot sign in', () => {
    it.each([
      [CODES.IDENTITY_CREDENTIALS_REJECTED, NEUTRAL],
      [
        CODES.IDENTITY_SIGN_IN_THROTTLED,
        'Error: hemos parado los intentos durante un rato. Vuelve a probar más tarde o restablece la contraseña.',
      ],
      [
        CODES.IDENTITY_SDK_UNAVAILABLE,
        'Error: sin conexión. Lo que has escrito sigue aquí: vuelve a intentarlo cuando tengas conexión.',
      ],
    ])(
      'shows the error of %s, with what was written and the focus where they were',
      async (code, text) => {
        const { identity, location } = await openSignIn();
        identity.auth.signIn.mockRejectedValueOnce(new CodedError(code));

        signIn();

        await screen.findByText(text.replace('Error: ', ''), { exact: false });
        expect(screen.getAllByRole('alert').map((region) => region.textContent)).toContain(text);
        expect((emailField() as HTMLInputElement).value).toBe(EMAIL);
        expect((passwordField() as HTMLInputElement).value).toBe(PASSWORD);
        expect(document.activeElement).toBe(signInButton());
        expect(signInButton().getAttribute('aria-disabled')).toBeNull();
        expect(location.history).toEqual(['/sign-in']);
      },
    );

    it('lets the person try again after an error', async () => {
      const { identity, location } = await openSignIn();
      identity.auth.signIn.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_CREDENTIALS_REJECTED),
      );
      signIn(EMAIL, 'wrong');
      await screen.findByText(NEUTRAL.replace('Error: ', ''), { exact: false });

      signIn();

      await screen.findByText('Home');
      expect(identity.auth.signIn).toHaveBeenCalledTimes(2);
      expect(location.history).toEqual(['/']);
    });

    // ADR-0011: an Identity Platform user with no account here, as an orphan of a sign-up, gets the
    // error of wrong credentials and stays signed out, so nothing says whether an account exists.
    it('signs out a user that the API does not know, and shows the neutral error', async () => {
      const { identity, session, location, reportError } = await openSignIn('/sign-in', () =>
        Response.json({ statusCode: 401, code: 'ACCOUNT_NOT_FOUND' }, { status: 401 }),
      );

      signIn();

      await screen.findByText(NEUTRAL.replace('Error: ', ''), { exact: false });
      expect(identity.auth.signOut).toHaveBeenCalledOnce();
      expect(session.state()).toEqual({ status: 'signed-out' });
      expect(location.history).toEqual(['/sign-in']);
      expect(reportError).not.toHaveBeenCalled();
    });

    it('reports an unexpected failure of the SDK with its code alone', async () => {
      const { identity, reportError } = await openSignIn();
      identity.auth.signIn.mockRejectedValueOnce(new CodedError(CODES.IDENTITY_SIGN_IN_FAILED));

      signIn();

      await waitFor(() => {
        expect(reportError).toHaveBeenCalledOnce();
      });
      const reported = reportError.mock.calls
        .map(([error]) => JSON.stringify(error, Object.getOwnPropertyNames(error)))
        .join('\n');
      expect(reported).not.toContain(EMAIL);
      expect(reported).not.toContain(PASSWORD);
    });
  });
});

// n2 of M4: from a recipe that cannot be shown, which may not be the person's own.
describe('c1 from a recipe that is not available', () => {
  const LEAD = 'Al entrar, comprobaremos si puedes ver la receta.';

  it('says what signing in is for', async () => {
    await openInHistory(CHECK_RECIPE_STATE);
    expect(screen.getByText(LEAD)).toBeDefined();
  });

  it('says it of a collection too', async () => {
    await openInHistory(CHECK_COLLECTION_STATE);
    expect(screen.getByText('Al entrar, comprobaremos si puedes ver la colección.')).toBeDefined();
  });

  it('says nothing of it from anywhere else', async () => {
    await openInHistory(null);
    expect(screen.queryByText(LEAD)).toBeNull();
  });
});
