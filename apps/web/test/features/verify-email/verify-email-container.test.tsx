import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Router, Switch } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { GuestRoute, RequireSession } from '../../../src/app/route-guard';
import { arrivedSignedOut } from '../../../src/features/sign-in/return-path';
import { VerifyEmailContainer } from '../../../src/features/verify-email/verify-email-container';
import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession } from '../../../src/shared/session/session';
import { SessionProvider } from '../../../src/shared/session/session-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';
import { FAKE_EMAIL, fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

/** The email of the person, isolated as G2 asks for `{correo}`, with FSI and PDI around it. */
const ISOLATED_EMAIL = `⁨${FAKE_EMAIL}⁩`;

/** The account, as `GET /me` gives it (ADR-0011). */
function account(emailVerified: boolean) {
  return {
    alias: 'nueva',
    emailVerified,
    timeZone: 'Europe/Madrid',
    pendingTimeZone: null,
    onboardingAnswer: null,
    aliasChange: { allowed: false, firstAllowedOn: '2027-01-03' },
  };
}

/**
 * c7 at its address, as the app has it: behind `RequireSession`, with the session of the page, a
 * person whose email is `verified` or not, and an API that answers `GET /me` as the test says.
 */
async function openVerifyEmail({
  verified = false,
  answer = () => Response.json(account(false)),
}: { verified?: boolean; answer?: () => Response } = {}) {
  const fetch = vi.fn(() => Promise.resolve(answer()));
  vi.stubGlobal('fetch', fetch);
  const identity = fakeIdentity();
  const session = createSession(() => Promise.resolve(identity.auth));
  const client = createApiClient('http://api.test', session);
  const reportError = vi.fn<ReportHandledError>();
  const location = memoryLocation({ path: '/verify-email', record: true });
  render(
    <AppIntlProvider>
      <SessionProvider session={session}>
        <Router hook={location.hook}>
          <ScreenFocus>
            <Switch>
              <Route path="/verify-email">
                <RequireSession>
                  <VerifyEmailContainer client={client} reportError={reportError} />
                </RequireSession>
              </Route>
              <Route path="/sign-in">
                <GuestRoute>{() => <p>Sign-in screen</p>}</GuestRoute>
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
  const person = fakeUser({ emailVerified: verified });
  act(() => {
    identity.emit(person);
  });
  return { fetch, identity, person, session, location, reportError };
}

function button(name: string) {
  return screen.getByRole('button', { name });
}

/** The text of every live region of the page that holds a message. */
function messages(): string[] {
  return [...screen.getAllByRole('status'), ...screen.getAllByRole('alert')]
    .map((region) => region.textContent)
    .filter((text) => text !== '');
}

describe('VerifyEmailContainer', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // G2 § 15, c7: what to do, «Ya lo verifiqué», «Reenviar el correo» with its help, «Cerrar sesión».
  describe('when it opens', () => {
    it('says where the link went, with the email of the person, and offers its three buttons', async () => {
      await openVerifyEmail();

      expect(screen.getByRole('heading', { level: 1, name: 'Revisa tu correo' })).toBeDefined();
      expect(
        screen.getByText(
          `Te hemos enviado un enlace a ${ISOLATED_EMAIL}. Ábrelo para confirmar que el correo es tuyo y vuelve aquí.`,
        ),
      ).toBeDefined();
      expect(button('Ya lo verifiqué')).toBeDefined();
      expect(button('Cerrar sesión')).toBeDefined();
      expect(button('Reenviar el correo').getAttribute('aria-describedby')).toBe(
        screen.getByText('¿No te ha llegado? Mira en el correo no deseado o pide otro.').id,
      );
      expect(messages()).toEqual([]);
    });

    // The first email belongs to the sign-up (T11, ADR-0011): a visit to c7 sends none.
    it('sends no email on its own', async () => {
      const { identity } = await openVerifyEmail();

      expect(identity.auth.sendEmailVerification).not.toHaveBeenCalled();
    });

    it('sends an account whose email is verified home, in place of c7', async () => {
      const { location } = await openVerifyEmail({ verified: true });

      expect(screen.getByText('Home')).toBeDefined();
      expect(location.history).toEqual(['/']);
    });
  });

  describe('with «Reenviar el correo»', () => {
    it('sends another email, and says so with the email of the person', async () => {
      const { identity } = await openVerifyEmail();

      fireEvent.click(button('Reenviar el correo'));

      await screen.findByText('te hemos enviado otro correo', { exact: false });
      expect(identity.auth.sendEmailVerification).toHaveBeenCalledOnce();
      expect(messages()).toEqual([`Info: te hemos enviado otro correo a ${ISOLATED_EMAIL}.`]);
    });

    it('asks the person to wait when Identity Platform stops the emails', async () => {
      const { identity } = await openVerifyEmail();
      identity.auth.sendEmailVerification.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_VERIFICATION_THROTTLED),
      );

      fireEvent.click(button('Reenviar el correo'));

      await screen.findByText('varios correos', { exact: false });
      expect(messages()).toEqual([
        'Aviso: ya te hemos enviado varios correos. Espera un rato antes de pedir otro.',
      ]);
    });

    it('reports an unexpected failure with its code alone, and shows the error of our side', async () => {
      const { identity, reportError } = await openVerifyEmail();
      identity.auth.sendEmailVerification.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_VERIFICATION_FAILED),
      );

      fireEvent.click(button('Reenviar el correo'));

      await screen.findByText('algo ha fallado', { exact: false });
      expect(screen.getByRole('alert').textContent).toBe(
        'Error: algo ha fallado por nuestra parte. Vuelve a intentarlo en un rato.',
      );
      expect(reportError.mock.calls[0]?.[0]).toMatchObject({
        code: CODES.IDENTITY_VERIFICATION_FAILED,
      });
    });
  });

  describe('with «Reenviar el correo», once the person left', () => {
    it('changes nothing when the email is sent after the person left', async () => {
      const { identity, location } = await openVerifyEmail();
      let finish: () => void = () => undefined;
      identity.auth.sendEmailVerification.mockReturnValueOnce(
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
      );
      fireEvent.click(button('Reenviar el correo'));

      act(() => {
        location.navigate('/');
      });
      await act(async () => {
        finish();
        await settle();
      });

      expect(screen.getByText('Home')).toBeDefined();
      expect(screen.queryByText('otro correo', { exact: false })).toBeNull();
    });
  });

  describe('with «Ya lo verifiqué»', () => {
    it('reads the person again and goes home, in place of c7, once the email is verified', async () => {
      const { identity, person, fetch, location } = await openVerifyEmail({
        answer: () => Response.json(account(true)),
      });
      identity.auth.refreshUser.mockImplementationOnce(() => {
        person.emailVerified = true;
        return Promise.resolve(person);
      });

      fireEvent.click(button('Ya lo verifiqué'));

      await screen.findByText('Home');
      expect(identity.auth.refreshUser).toHaveBeenCalledOnce();
      expect(fetch).toHaveBeenCalledOnce();
      expect(location.history).toEqual(['/']);
    });

    it('says that it does not see the email verified yet, and stays', async () => {
      const { location } = await openVerifyEmail();

      fireEvent.click(button('Ya lo verifiqué'));

      await screen.findByText('todavía no vemos', { exact: false });
      expect(messages()).toEqual([
        'Aviso: todavía no vemos tu correo verificado. Abre el enlace del último correo que te enviamos y vuelve a probar.',
      ]);
      expect(location.history).toEqual(['/verify-email']);
    });

    // D-PASSWORD: unverified if either says so. The page knows what the SDK read before the API has
    // answered, and c7 stays until both agree.
    it('stays while the API does not see the email verified, though the SDK does', async () => {
      const { identity, person, location } = await openVerifyEmail();
      identity.auth.refreshUser.mockImplementationOnce(() => {
        person.emailVerified = true;
        return Promise.resolve(person);
      });

      fireEvent.click(button('Ya lo verifiqué'));

      await screen.findByText('todavía no vemos', { exact: false });
      expect(location.history).toEqual(['/verify-email']);
    });

    it('makes both buttons inactive while it checks, and sends nothing on a second press', async () => {
      const { identity } = await openVerifyEmail();
      identity.auth.refreshUser.mockReturnValueOnce(new Promise(() => undefined));

      fireEvent.click(button('Ya lo verifiqué'));
      fireEvent.click(button('Ya lo verifiqué'));
      fireEvent.click(button('Reenviar el correo'));
      await act(settle);

      expect(identity.auth.refreshUser).toHaveBeenCalledOnce();
      expect(identity.auth.sendEmailVerification).not.toHaveBeenCalled();
      expect(button('Ya lo verifiqué').getAttribute('aria-disabled')).toBe('true');
      expect(button('Reenviar el correo').getAttribute('aria-disabled')).toBe('true');
    });

    it('goes nowhere when the check ends after the person left', async () => {
      const { identity, person, location } = await openVerifyEmail({
        answer: () => Response.json(account(true)),
      });
      let finish: () => void = () => undefined;
      identity.auth.refreshUser.mockReturnValueOnce(
        new Promise((resolve) => {
          finish = () => {
            person.emailVerified = true;
            resolve(person);
          };
        }),
      );
      fireEvent.click(button('Ya lo verifiqué'));

      act(() => {
        location.navigate('/');
      });
      await act(async () => {
        finish();
        await settle();
      });

      expect(location.history).toEqual(['/verify-email', '/']);
    });
  });

  // D-AUTHEXTRA: «Cerrar sesión», on this device. c1 then says so, from the state of the history.
  describe('with «Cerrar sesión»', () => {
    it('signs out, and opens c1 with the signal of the state of the history', async () => {
      const { identity, session, location } = await openVerifyEmail();

      fireEvent.click(button('Cerrar sesión'));

      await screen.findByText('Sign-in screen');
      expect(identity.auth.signOut).toHaveBeenCalledOnce();
      expect(session.state()).toEqual({ status: 'signed-out' });
      expect(location.history.at(-1)).toBe('/sign-in');
      expect(arrivedSignedOut(location.state)).toBe(true);
    });

    it('shows the error of our side when it cannot sign out, and reports it', async () => {
      const { identity, reportError } = await openVerifyEmail();
      identity.auth.signOut.mockRejectedValueOnce(new CodedError(CODES.IDENTITY_SIGN_OUT_FAILED));

      fireEvent.click(button('Cerrar sesión'));

      await screen.findByText('algo ha fallado', { exact: false });
      await waitFor(() => {
        expect(reportError).toHaveBeenCalledOnce();
      });
      expect(reportError.mock.calls[0]?.[0]).toMatchObject({
        code: CODES.IDENTITY_SIGN_OUT_FAILED,
      });
      expect(button('Cerrar sesión').getAttribute('aria-disabled')).toBeNull();
    });
  });
});
