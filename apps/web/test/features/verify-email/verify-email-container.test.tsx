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

/**
 * Every ref that `useOnScreen` gave on this page. React drops the state update of a screen that
 * unmounted, so the only way to see whether c7 still changes its state once the person left is to
 * keep it mounted and tell it, through these refs, that they left.
 */
const onScreenRefs = vi.hoisted(() => new Set<{ current: boolean }>());

vi.mock('../../../src/shared/ui/screen/use-on-screen', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../src/shared/ui/screen/use-on-screen')>();
  return {
    useOnScreen: () => {
      const onScreen = actual.useOnScreen();
      onScreenRefs.add(onScreen);
      return onScreen;
    },
  };
});

/** What `useOnScreen` says once the person has left, while the screen stays mounted. */
function leaveWithoutUnmounting(): void {
  for (const onScreen of onScreenRefs) onScreen.current = false;
}

/** The email of the person, isolated as G2 asks for `{correo}`, with FSI and PDI around it. */
const ISOLATED_EMAIL = `⁨${FAKE_EMAIL}⁩`;

/** A call to the identity that the test ends when it says, with `resolve` or `reject`. */
function pending<T>() {
  let resolve: (value: T) => void = () => undefined;
  let reject: (failure: unknown) => void = () => undefined;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

/**
 * The account, as `GET /me` gives it (ADR-0011): with the question of onboarding answered, unless
 * the test says otherwise.
 */
function account(emailVerified: boolean, onboardingAnswer: 'gusto' | null = 'gusto') {
  return {
    alias: 'nueva',
    emailVerified,
    timeZone: 'Europe/Madrid',
    pendingTimeZone: null,
    onboardingAnswer,
    aliasChange: { allowed: false, firstAllowedOn: '2027-01-03' },
    accessibility: null,
    avatar: { kind: 'initial' },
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
    onScreenRefs.clear();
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

      await screen.findByText('Home');
      expect(location.history).toEqual(['/']);
    });

    // D-ONBOARDING: the same `GET /me` as «Ya lo verifiqué» says whether the question has its answer.
    it('sends an account whose email is verified to 17a instead, while the question has no answer', async () => {
      const { fetch, location } = await openVerifyEmail({
        verified: true,
        answer: () => Response.json(account(true, null)),
      });

      await screen.findByText('Onboarding');
      expect(fetch).toHaveBeenCalledOnce();
      expect(location.history).toEqual(['/onboarding']);
    });
  });

  // The email is verified another way while c7 is open, as from the link in another tab. c7 asks
  // the API for the account, as «Ya lo verifiqué» does, and leads where that answer says.
  describe('when the email turns verified elsewhere', () => {
    /** The session turns verified, as when another tab opens the link of the email. */
    function verifyElsewhere({ identity, person }: Awaited<ReturnType<typeof openVerifyEmail>>) {
      person.emailVerified = true;
      act(() => {
        identity.emit(person);
      });
    }

    it('goes to 17a, in place of c7, while the question of onboarding has no answer', async () => {
      const page = await openVerifyEmail({ answer: () => Response.json(account(true, null)) });

      verifyElsewhere(page);

      await screen.findByText('Onboarding');
      expect(page.fetch).toHaveBeenCalledOnce();
      expect(page.location.history).toEqual(['/onboarding']);
    });

    it('goes home, in place of c7, when the question has its answer', async () => {
      const page = await openVerifyEmail({ answer: () => Response.json(account(true)) });

      verifyElsewhere(page);

      await screen.findByText('Home');
      expect(page.fetch).toHaveBeenCalledOnce();
      expect(page.location.history).toEqual(['/']);
    });

    // As before T11.4, and as «Continuar» of c9: the email is verified whatever the API says, and
    // the question comes again on the next sign-in (D-ONBOARDING).
    it('goes home when the API cannot say, unreported', async () => {
      const page = await openVerifyEmail();
      page.fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));

      verifyElsewhere(page);

      await screen.findByText('Home');
      expect(page.fetch).toHaveBeenCalledOnce();
      expect(page.location.history).toEqual(['/']);
      expect(page.reportError).not.toHaveBeenCalled();
    });

    it('goes home on an answer outside the contract, and reports it with its code alone', async () => {
      const page = await openVerifyEmail({ answer: () => Response.json({ alias: 'nueva' }) });

      verifyElsewhere(page);

      await screen.findByText('Home');
      expect(page.reportError).toHaveBeenCalledExactlyOnceWith(
        new CodedError(CODES.API_CONTRACT_MISMATCH),
      );
    });

    it('makes «Ya lo verifiqué» and «Reenviar el correo» inactive while it asks', async () => {
      const page = await openVerifyEmail();
      page.fetch.mockReturnValueOnce(new Promise(() => undefined));

      verifyElsewhere(page);

      await waitFor(() => {
        expect(button('Ya lo verifiqué').getAttribute('aria-disabled')).toBe('true');
      });
      expect(button('Reenviar el correo').getAttribute('aria-disabled')).toBe('true');
      fireEvent.click(button('Ya lo verifiqué'));
      expect(page.identity.auth.refreshUser).not.toHaveBeenCalled();
    });
  });

  describe('with «Reenviar el correo»', () => {
    // G2 § 15, c7, as c1 says «Info: iniciando sesión…» (c3).
    it('says that it is sending while it sends, with both buttons inactive', async () => {
      const { identity } = await openVerifyEmail();
      identity.auth.sendEmailVerification.mockReturnValueOnce(new Promise(() => undefined));

      fireEvent.click(button('Reenviar el correo'));

      expect(messages()).toEqual(['Info: enviando el correo…']);
      expect(button('Reenviar el correo').getAttribute('aria-disabled')).toBe('true');
      expect(button('Ya lo verifiqué').getAttribute('aria-disabled')).toBe('true');
    });

    // A ref, and not the state: React renders the inactive buttons at the end of a press, and a
    // second press can arrive before that.
    it('sends one email when the buttons are pressed again before the page renders', async () => {
      const { identity } = await openVerifyEmail();
      identity.auth.sendEmailVerification.mockReturnValueOnce(new Promise(() => undefined));

      act(() => {
        button('Reenviar el correo').click();
        button('Reenviar el correo').click();
        button('Ya lo verifiqué').click();
      });
      await act(settle);

      expect(identity.auth.sendEmailVerification).toHaveBeenCalledOnce();
      expect(identity.auth.refreshUser).not.toHaveBeenCalled();
    });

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

    it('changes no state of its own once the person left, though the screen is still mounted', async () => {
      const { identity } = await openVerifyEmail();
      const send = pending<undefined>();
      identity.auth.sendEmailVerification.mockReturnValueOnce(send.promise);
      fireEvent.click(button('Reenviar el correo'));

      leaveWithoutUnmounting();
      await act(async () => {
        send.resolve(undefined);
        await settle();
      });

      expect(messages()).toEqual(['Info: enviando el correo…']);
      expect(button('Reenviar el correo').getAttribute('aria-disabled')).toBe('true');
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

    // G2 § 15, «El recorrido», and D-ONBOARDING: 17a while its question has no answer.
    it('goes to 17a instead, in place of c7, when the question of onboarding has no answer', async () => {
      const { identity, person, location } = await openVerifyEmail({
        answer: () => Response.json(account(true, null)),
      });
      identity.auth.refreshUser.mockImplementationOnce(() => {
        person.emailVerified = true;
        return Promise.resolve(person);
      });

      fireEvent.click(button('Ya lo verifiqué'));

      await screen.findByText('Onboarding');
      expect(location.history).toEqual(['/onboarding']);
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

    // G2 § 15, c7, as c1 says «Info: iniciando sesión…» (c3).
    it('says that it is checking while it checks', async () => {
      const { identity } = await openVerifyEmail();
      identity.auth.refreshUser.mockReturnValueOnce(new Promise(() => undefined));

      fireEvent.click(button('Ya lo verifiqué'));

      expect(messages()).toEqual(['Info: comprobando tu correo…']);
    });

    // A ref, and not the state: React renders the inactive buttons at the end of a press, and a
    // second press can arrive before that.
    it('checks once when the buttons are pressed again before the page renders', async () => {
      const { identity } = await openVerifyEmail();
      identity.auth.refreshUser.mockReturnValueOnce(new Promise(() => undefined));

      act(() => {
        button('Ya lo verifiqué').click();
        button('Ya lo verifiqué').click();
        button('Reenviar el correo').click();
      });
      await act(settle);

      expect(identity.auth.refreshUser).toHaveBeenCalledOnce();
      expect(identity.auth.sendEmailVerification).not.toHaveBeenCalled();
    });

    it('checks again once the first check has ended', async () => {
      const { identity } = await openVerifyEmail();
      fireEvent.click(button('Ya lo verifiqué'));
      await screen.findByText('todavía no vemos', { exact: false });

      fireEvent.click(button('Ya lo verifiqué'));

      await waitFor(() => {
        expect(identity.auth.refreshUser).toHaveBeenCalledTimes(2);
      });
    });

    // The hold is for the check alone: once it ends with the email not verified, a verification
    // that arrives another way, as from another tab, sends the person home as on arrival.
    it('lets a later verification from elsewhere send the person home, after «pendiente»', async () => {
      const { identity, person, location } = await openVerifyEmail();
      fireEvent.click(button('Ya lo verifiqué'));
      await screen.findByText('todavía no vemos', { exact: false });

      person.emailVerified = true;
      act(() => {
        identity.emit(person);
      });

      await screen.findByText('Home');
      expect(location.history).toEqual(['/']);
    });

    it('lets a later verification from elsewhere send the person home, after a failure of the SDK', async () => {
      const { identity, person, location } = await openVerifyEmail();
      identity.auth.refreshUser.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_NETWORK_FAILED),
      );
      fireEvent.click(button('Ya lo verifiqué'));
      await screen.findByText('sin conexión', { exact: false });

      person.emailVerified = true;
      act(() => {
        identity.emit(person);
      });

      await screen.findByText('Home');
      expect(location.history).toEqual(['/']);
    });

    // D-PASSWORD: the SDK alone never sends the person on once the API said no, until a check that
    // both confirm. Even if the next check cannot ask.
    it('keeps holding the route after the API said no to what the SDK read, also through a failure', async () => {
      const { identity, person, location } = await openVerifyEmail();
      identity.auth.refreshUser.mockImplementationOnce(() => {
        person.emailVerified = true;
        return Promise.resolve(person);
      });
      fireEvent.click(button('Ya lo verifiqué'));
      await screen.findByText('todavía no vemos', { exact: false });

      identity.auth.refreshUser.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_NETWORK_FAILED),
      );
      fireEvent.click(button('Ya lo verifiqué'));
      await screen.findByText('sin conexión', { exact: false });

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

    // «Cerrar sesión» is the newest press: a check or a send that was running when it was pressed
    // ends without a word and goes nowhere, so the error of signing out stays.
    describe('while a check or a send runs', () => {
      const SIGN_OUT_ERROR =
        'Error: algo ha fallado por nuestra parte. Vuelve a intentarlo en un rato.';

      it('keeps the error of signing out when the check ends after it', async () => {
        const { identity, person } = await openVerifyEmail();
        const refresh = pending<typeof person>();
        identity.auth.refreshUser.mockReturnValueOnce(refresh.promise);
        identity.auth.signOut.mockRejectedValueOnce(new CodedError(CODES.IDENTITY_SIGN_OUT_FAILED));
        fireEvent.click(button('Ya lo verifiqué'));
        fireEvent.click(button('Cerrar sesión'));
        await screen.findByText('algo ha fallado', { exact: false });

        refresh.resolve(person);

        await waitFor(() => {
          expect(button('Ya lo verifiqué').getAttribute('aria-disabled')).toBeNull();
        });
        expect(messages()).toEqual([SIGN_OUT_ERROR]);
      });

      it('stays on c7 with that error when the check ends finding the email verified', async () => {
        const { identity, person, location } = await openVerifyEmail({
          answer: () => Response.json(account(true)),
        });
        const refresh = pending<typeof person>();
        identity.auth.refreshUser.mockReturnValueOnce(refresh.promise);
        identity.auth.signOut.mockRejectedValueOnce(new CodedError(CODES.IDENTITY_SIGN_OUT_FAILED));
        fireEvent.click(button('Ya lo verifiqué'));
        fireEvent.click(button('Cerrar sesión'));
        await screen.findByText('algo ha fallado', { exact: false });

        person.emailVerified = true;
        refresh.resolve(person);

        await waitFor(() => {
          expect(button('Ya lo verifiqué').getAttribute('aria-disabled')).toBeNull();
        });
        expect(messages()).toEqual([SIGN_OUT_ERROR]);
        expect(location.history).toEqual(['/verify-email']);
      });

      it('keeps the error of signing out when the email is sent after it', async () => {
        const { identity } = await openVerifyEmail();
        const send = pending<undefined>();
        identity.auth.sendEmailVerification.mockReturnValueOnce(send.promise);
        identity.auth.signOut.mockRejectedValueOnce(new CodedError(CODES.IDENTITY_SIGN_OUT_FAILED));
        fireEvent.click(button('Reenviar el correo'));
        fireEvent.click(button('Cerrar sesión'));
        await screen.findByText('algo ha fallado', { exact: false });

        send.resolve(undefined);

        await waitFor(() => {
          expect(button('Reenviar el correo').getAttribute('aria-disabled')).toBeNull();
        });
        expect(messages()).toEqual([SIGN_OUT_ERROR]);
      });

      it('signs out and opens c1 when signing out works, whatever the check says later', async () => {
        const { identity, person, location } = await openVerifyEmail();
        const refresh = pending<typeof person>();
        identity.auth.refreshUser.mockReturnValueOnce(refresh.promise);
        fireEvent.click(button('Ya lo verifiqué'));
        fireEvent.click(button('Cerrar sesión'));
        await screen.findByText('Sign-in screen');

        await act(async () => {
          refresh.resolve(person);
          await settle();
        });

        expect(screen.getByText('Sign-in screen')).toBeDefined();
        expect(location.history.at(-1)).toBe('/sign-in');
      });
    });
  });
});
