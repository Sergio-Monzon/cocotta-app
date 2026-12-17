import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Router, Switch } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { GuestRoute } from '../../../src/app/route-guard';
import type { AccessibilitySync } from '../../../src/features/accessibility-sync/accessibility-sync';
import { typedEmailState } from '../../../src/features/sign-in/return-path';
import { SignUpContainer } from '../../../src/features/sign-up/sign-up-container';
import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession } from '../../../src/shared/session/session';
import { SessionProvider } from '../../../src/shared/session/session-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';
import { fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

const CODE = '0123-4567-89AB-CDEF-GHJK-MNPQ';
const EMAIL = 'nueva@example.com';
const PASSWORD = 'tomate azul lunes cuchara';
const ALIAS = 'nueva_cocinera';

const BUSY = 'Error: hay demasiadas altas a la vez. Vuelve a intentarlo en unos segundos.';
const EMAIL_TAKEN =
  'Error: no podemos crear una cuenta con este correo. Si ya tienes una, inicia sesión o restablece la contraseña.';
const CODE_SPENT =
  'Error: este código ya no sirve: se ha intentado usar demasiadas veces. Pide otro a quien te invitó.';

function created() {
  return Response.json({ alias: ALIAS, timeZone: 'Europe/Madrid' }, { status: 201 });
}

function refused(status: number, code: string) {
  return Response.json({ statusCode: status, code }, { status });
}

/**
 * c4 on its route, signed out, as the app has it: held by the guard of that route, with the session
 * of the page and the API client that signs its requests, and a stand-in for c7 and the home page.
 */
async function openSignUp(
  answer: () => Response | Promise<Response> = created,
  accessibilitySync?: Pick<AccessibilitySync, 'signedIn'>,
) {
  const fetch = vi.fn<(request: Request) => Promise<Response>>(() => Promise.resolve(answer()));
  vi.stubGlobal('fetch', fetch);
  const identity = fakeIdentity();
  identity.auth.signIn.mockImplementation(() =>
    Promise.resolve(fakeUser({ emailVerified: false })),
  );
  const session = createSession(() => Promise.resolve(identity.auth));
  const client = createApiClient('http://api.test', session);
  const reportError = vi.fn<ReportHandledError>();
  const location = memoryLocation({ path: '/sign-up', record: true });
  render(
    <AppIntlProvider>
      <SessionProvider session={session}>
        <Router hook={location.hook}>
          <ScreenFocus>
            <Switch>
              <Route path="/sign-up">
                <GuestRoute>
                  {(hold) => (
                    <SignUpContainer
                      client={client}
                      reportError={reportError}
                      accessibilitySync={accessibilitySync}
                      holdRoute={hold}
                    />
                  )}
                </GuestRoute>
              </Route>
              <Route path="/verify-email">
                <p>Verify</p>
              </Route>
              <Route path="/sign-in">
                <p>Sign in</p>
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
  await screen.findByRole('heading', { level: 1, name: 'Crea tu cuenta' });
  return { fetch, identity, location, reportError };
}

function codeField() {
  return screen.getByRole('textbox', { name: 'Código de invitación' });
}

function emailField() {
  return screen.getByRole('textbox', { name: 'Correo electrónico' });
}

/** A password field has no role while it hides what was written, so it is found by its label. */
function passwordField() {
  return screen.getByLabelText('Contraseña', { selector: 'input' });
}

function aliasField() {
  return screen.getByRole('textbox', { name: 'Alias' });
}

function createButton() {
  return screen.getByRole('button', { name: 'Crear la cuenta' });
}

/** Writes the four fields, and presses «Crear la cuenta» with the focus on it, as a person does. */
function fillAndSend(
  fields: Partial<Record<'code' | 'email' | 'password' | 'alias', string>> = {},
) {
  fireEvent.change(codeField(), { target: { value: fields.code ?? CODE } });
  fireEvent.change(emailField(), { target: { value: fields.email ?? EMAIL } });
  fireEvent.change(passwordField(), { target: { value: fields.password ?? PASSWORD } });
  fireEvent.change(aliasField(), { target: { value: fields.alias ?? ALIAS } });
  createButton().focus();
  fireEvent.click(createButton());
}

/** The values that the four fields hold now. */
function written() {
  return [codeField(), emailField(), passwordField(), aliasField()].map(
    (field) => (field as HTMLInputElement).value,
  );
}

describe('SignUpContainer', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // D-TZ: the zone is detected with `Intl` and never asked. The screen reads it while it mounts.
  describe('at rest', () => {
    it('takes the zone of this device to the note, with its identifier and the name of Intl', async () => {
      await openSignUp();

      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const note = screen.getByText(/^Usaremos la zona horaria de este dispositivo,/);
      expect(note.textContent).toContain(`${zone} (`);
      expect(note.textContent).toMatch(
        / \([^)]+\), para saber cuándo empieza y termina tu día\. Puedes cambiarla en Ajustes\.$/,
      );
    });

    // D-TZFALLBACK: a browser that does not know its zone says «Etc/Unknown», which `Intl` refuses
    // to name and the API refuses as `TIME_ZONE_INVALID`. c4 shows and sends Europe/Madrid instead.
    it('shows and sends Europe/Madrid when the browser does not know its zone', async () => {
      const options = Intl.DateTimeFormat().resolvedOptions();
      vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
        ...options,
        timeZone: 'Etc/Unknown',
      });
      const { fetch } = await openSignUp();

      const note = screen.getByText(/^Usaremos la zona horaria de este dispositivo,/);
      expect(note.textContent).toContain('Europe/Madrid (');
      fillAndSend();
      await screen.findByText('Verify');
      const body = (await fetch.mock.calls[0]?.[0].json()) as Record<string, string>;
      expect(body.timeZone).toBe('Europe/Madrid');
    });

    it('asks for no zone, and shows the screen at rest', async () => {
      await openSignUp();

      expect(screen.queryByRole('combobox')).toBeNull();
      expect(createButton().getAttribute('aria-disabled')).toBeNull();
      expect(screen.getAllByRole('alert').every((region) => region.textContent === '')).toBe(true);
    });
  });

  // G2 § 15, «El recorrido»: c4 → the API creates the account → the web signs in with that email and
  // that password and asks Identity Platform for the verification email → c7.
  describe('when it creates the account', () => {
    it('sends what was written with the zone of this device, signs in, asks for the email, and opens c7', async () => {
      const { fetch, identity, location } = await openSignUp();

      fillAndSend();

      await screen.findByText('Verify');
      const body = (await fetch.mock.calls[0]?.[0].json()) as Record<string, string>;
      expect(body).toEqual({
        invitationCode: CODE,
        email: EMAIL,
        password: PASSWORD,
        alias: ALIAS,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      expect(identity.auth.signIn).toHaveBeenCalledExactlyOnceWith(EMAIL, PASSWORD);
      expect(identity.auth.sendEmailVerification).toHaveBeenCalledOnce();
      expect(location.history).toEqual(['/verify-email']);
    });

    // D-ACCSYNC: the new account adopts the choices of ACC-1 of the device.
    it('hands the new account to the sync of ACC-1 of the page', async () => {
      const accessibilitySync = { signedIn: vi.fn() };
      await openSignUp(created, accessibilitySync);

      fillAndSend();

      await screen.findByText('Verify');
      expect(accessibilitySync.signedIn).toHaveBeenCalledExactlyOnceWith(null);
    });

    it('sends the alias in lowercase, as the field shows it', async () => {
      const { fetch } = await openSignUp();

      fillAndSend({ alias: 'Nueva_Cocinera' });

      await screen.findByText('Verify');
      const body = (await fetch.mock.calls[0]?.[0].json()) as Record<string, string>;
      expect(body.alias).toBe(ALIAS);
    });

    it('says that it is creating the account, and keeps «Crear la cuenta» inactive', async () => {
      let answer: (response: Response) => void = () => undefined;
      await openSignUp(() => new Promise<Response>((resolve) => (answer = resolve)));

      fillAndSend();

      await screen.findByText('creando la cuenta…', { exact: false });
      expect(createButton().getAttribute('aria-disabled')).toBe('true');
      expect(document.activeElement).toBe(createButton());
      answer(created());
      await screen.findByText('Verify');
    });

    it('sends once, however many times «Crear la cuenta» is pressed while it creates', async () => {
      let answer: (response: Response) => void = () => undefined;
      const { fetch } = await openSignUp(
        () => new Promise<Response>((resolve) => (answer = resolve)),
      );

      fillAndSend();
      fireEvent.click(createButton());
      fireEvent.submit(createButton());

      await waitFor(() => {
        expect(fetch).toHaveBeenCalledOnce();
      });
      answer(created());
      await screen.findByText('Verify');
      expect(fetch).toHaveBeenCalledOnce();
    });

    // ADR-0012: the session that c4 opens is unverified, and `GuestRoute` would send it home while
    // c4 still asks for the first email. c4 holds its route until it sends the person on.
    it('holds its route while the new session asks for the first email', async () => {
      const { identity } = await openSignUp();
      let sent: () => void = () => undefined;
      identity.auth.sendEmailVerification.mockImplementationOnce(
        () => new Promise<void>((resolve) => (sent = resolve)),
      );

      fillAndSend();

      await waitFor(() => {
        expect(identity.auth.sendEmailVerification).toHaveBeenCalledOnce();
      });
      expect(screen.queryByText('Home')).toBeNull();
      expect(screen.getByRole('heading', { level: 1, name: 'Crea tu cuenta' })).toBeDefined();
      sent();
      await screen.findByText('Verify');
    });
  });

  // D-SIGNUPAFTER201 (PO, 7/12/2026): the account exists and its code is spent, so c4 never sends
  // it again. The person signs in on c1, which starts with the email written here and leads on to c7.
  describe('when the account exists and signing in fails', () => {
    it('opens c1 in place of c4, with the email in the state of the history and not in the address', async () => {
      const { fetch, identity, location } = await openSignUp();
      identity.auth.signIn.mockRejectedValueOnce(new CodedError(CODES.IDENTITY_NETWORK_FAILED));

      fillAndSend();

      await screen.findByText('Sign in');
      expect(location.history).toEqual(['/sign-in']);
      expect(location.state).toEqual(typedEmailState(EMAIL));
      expect(JSON.stringify(location.state)).not.toContain(PASSWORD);
      expect(fetch).toHaveBeenCalledOnce();
      expect(identity.auth.sendEmailVerification).not.toHaveBeenCalled();
    });
  });

  // D-SIGNUPLOSTRESPONSE (PO, 7/12/2026): the answer of a send that created the account was lost.
  describe('when the answer of an earlier send was lost', () => {
    it("signs in on the refusal of the next send, and opens c7 if the account was the person's", async () => {
      let sends = 0;
      const { fetch, identity, location } = await openSignUp(() => {
        sends += 1;
        return sends === 1
          ? Promise.reject(new TypeError('Failed to fetch'))
          : refused(410, 'INVITATION_USED');
      });

      fillAndSend();
      await screen.findByText('sin conexión', { exact: false });
      expect(identity.auth.signIn).not.toHaveBeenCalled();
      fireEvent.click(createButton());

      await screen.findByText('Verify');
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(identity.auth.signIn).toHaveBeenCalledExactlyOnceWith(EMAIL, PASSWORD);
      expect(identity.auth.sendEmailVerification).toHaveBeenCalledOnce();
      expect(location.history).toEqual(['/verify-email']);
    });

    it("shows the error of the field when the account was someone else's", async () => {
      let sends = 0;
      const { identity } = await openSignUp(() => {
        sends += 1;
        return sends === 1
          ? Promise.reject(new TypeError('Failed to fetch'))
          : refused(410, 'INVITATION_USED');
      });
      identity.auth.signIn.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_CREDENTIALS_REJECTED),
      );

      fillAndSend();
      await screen.findByText('sin conexión', { exact: false });
      fireEvent.click(createButton());

      await screen.findByText('este código ya se ha usado', { exact: false });
      await waitFor(() => {
        expect(document.activeElement).toBe(codeField());
      });
      expect(written()).toEqual([CODE, EMAIL, PASSWORD, ALIAS]);
    });

    // R4-001 of its native review was undone: refused credentials do not settle the lost answer,
    // because what is written now may differ from what the lost send carried, and c4 never keeps
    // that password (D-SIGNUPPASS). Each later refusal of the four signs in again, at the cost of
    // one try of the throttle of Identity Platform (D-BRUTE).
    it('signs in again after refused credentials, and opens c7 once the password is the one of the lost send', async () => {
      const otherPassword = 'pimiento verde martes tenedor';
      let sends = 0;
      const { fetch, identity, location } = await openSignUp(() => {
        sends += 1;
        return sends === 1
          ? Promise.reject(new TypeError('Failed to fetch'))
          : refused(410, 'INVITATION_USED');
      });
      identity.auth.signIn.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_CREDENTIALS_REJECTED),
      );

      fillAndSend();
      await screen.findByText('sin conexión', { exact: false });
      fillAndSend({ password: otherPassword });
      await screen.findByText('este código ya se ha usado', { exact: false });
      await waitFor(() => {
        expect(createButton().getAttribute('aria-disabled')).toBeNull();
      });
      fillAndSend();

      await screen.findByText('Verify');
      expect(fetch).toHaveBeenCalledTimes(3);
      expect(identity.auth.signIn.mock.calls).toEqual([
        [EMAIL, otherPassword],
        [EMAIL, PASSWORD],
      ]);
      expect(location.history).toEqual(['/verify-email']);
    });

    // The throttle answers nothing about the account: the lost answer may still be this one.
    it('signs in again on the next refusal after the throttle', async () => {
      let sends = 0;
      const { fetch, identity, location } = await openSignUp(() => {
        sends += 1;
        return sends === 1
          ? Promise.reject(new TypeError('Failed to fetch'))
          : refused(410, 'INVITATION_USED');
      });
      identity.auth.signIn.mockRejectedValueOnce(new CodedError(CODES.IDENTITY_SIGN_IN_THROTTLED));

      fillAndSend();
      await screen.findByText('sin conexión', { exact: false });
      fireEvent.click(createButton());
      await screen.findByText('este código ya se ha usado', { exact: false });
      await waitFor(() => {
        expect(createButton().getAttribute('aria-disabled')).toBeNull();
      });
      fireEvent.click(createButton());

      await screen.findByText('Verify');
      expect(fetch).toHaveBeenCalledTimes(3);
      expect(identity.auth.signIn).toHaveBeenCalledTimes(2);
      expect(location.history).toEqual(['/verify-email']);
    });

    it('does not sign in on a refusal when no earlier answer was lost', async () => {
      const { identity } = await openSignUp(() => refused(410, 'INVITATION_USED'));

      fillAndSend();

      await screen.findByText('este código ya se ha usado', { exact: false });
      expect(identity.auth.signIn).not.toHaveBeenCalled();
    });
  });

  // G2 § 15, c5 and c6: each error in its field, and what was written stays.
  describe('when a field is wrong', () => {
    it('checks the rules before sending, and sends nothing', async () => {
      const { fetch } = await openSignUp();

      fillAndSend({ email: 'demo@', password: 'corta' });

      await screen.findByText('escribe el correo completo', { exact: false });
      screen.getByText('la contraseña necesita al menos 15 caracteres', { exact: false });
      expect(fetch).not.toHaveBeenCalled();
      await waitFor(() => {
        expect(document.activeElement).toBe(emailField());
      });
    });

    // D-CODEATTEMPTS: the third sign-up with an email that already has an account.
    it('shows the error of the email and the one of the spent code at once, focusing the code', async () => {
      const { identity } = await openSignUp(() =>
        refused(409, 'IDENTITY_EMAIL_EXISTS_INVITATION_SPENT'),
      );

      fillAndSend();

      await screen.findByText(EMAIL_TAKEN.replace('Error: ', ''), { exact: false });
      screen.getByText(CODE_SPENT.replace('Error: ', ''), { exact: false });
      await waitFor(() => {
        expect(document.activeElement).toBe(codeField());
      });
      expect(written()).toEqual([CODE, EMAIL, PASSWORD, ALIAS]);
      expect(identity.auth.signIn).not.toHaveBeenCalled();
      expect(createButton().getAttribute('aria-disabled')).toBeNull();
    });

    it('takes away the errors of the last answer once it sends again', async () => {
      let answers = 0;
      await openSignUp(() => {
        answers += 1;
        return answers === 1 ? refused(409, 'ALIAS_UNAVAILABLE') : created();
      });

      fillAndSend();
      await screen.findByText('ese alias no está disponible', { exact: false });
      fillAndSend({ alias: 'otra_cocinera' });

      await screen.findByText('Verify');
      expect(screen.queryByText('ese alias no está disponible', { exact: false })).toBeNull();
    });
  });

  // D-SIGNUPBUSY and D-SIGNUPBUSYTEXT: «Error:» of the form above «Crear la cuenta», with what was
  // written intact.
  describe('when there are too many sign-ups at once', () => {
    it('says so above «Crear la cuenta», keeps what was written and marks no field', async () => {
      const { reportError } = await openSignUp(() => refused(503, 'SIGNUP_BUSY'));

      fillAndSend();

      await screen.findByText(BUSY.replace('Error: ', ''), { exact: false });
      expect(screen.getAllByRole('alert').map((region) => region.textContent)).toContain(BUSY);
      expect(written()).toEqual([CODE, EMAIL, PASSWORD, ALIAS]);
      expect(
        [codeField(), emailField(), passwordField(), aliasField()].some(
          (field) => field.getAttribute('aria-invalid') === 'true',
        ),
      ).toBe(false);
      expect(reportError).not.toHaveBeenCalled();
    });
  });

  it('sends the person nowhere if they left c4 while it created the account', async () => {
    let answer: (response: Response) => void = () => undefined;
    const { identity, location } = await openSignUp(
      () => new Promise<Response>((resolve) => (answer = resolve)),
    );

    fillAndSend();
    await screen.findByText('creando la cuenta…', { exact: false });
    act(() => {
      location.navigate('/');
    });
    await screen.findByText('Home');
    answer(created());
    await waitFor(() => {
      expect(identity.auth.sendEmailVerification).toHaveBeenCalledOnce();
    });
    await act(settle);

    expect(location.history).toEqual(['/sign-up', '/']);
    expect(screen.getByText('Home')).toBeDefined();
  });
});
