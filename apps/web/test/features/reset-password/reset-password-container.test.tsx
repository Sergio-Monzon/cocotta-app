import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Router, Switch } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { GuestRoute } from '../../../src/app/route-guard';
import { ResetPasswordContainer } from '../../../src/features/reset-password/reset-password-container';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession } from '../../../src/shared/session/session';
import { SessionProvider } from '../../../src/shared/session/session-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';
import { fakeIdentity, settle } from '../../shared/session/fake-identity';

const EMAIL = 'demo@example.com';
const SENT =
  'si hay una cuenta con ese correo, te llegará un enlace en unos minutos. Si no lo ves, mira en el correo no deseado.';

/** c8 on its route, signed out, as the app has it: for whoever has no session (`GuestRoute`). */
async function openResetPassword() {
  const identity = fakeIdentity();
  const session = createSession(() => Promise.resolve(identity.auth));
  const reportError = vi.fn<ReportHandledError>();
  const location = memoryLocation({ path: '/reset-password', record: true });
  render(
    <AppIntlProvider>
      <SessionProvider session={session}>
        <Router hook={location.hook}>
          <ScreenFocus>
            <Switch>
              <Route path="/reset-password">
                <GuestRoute>
                  {() => <ResetPasswordContainer reportError={reportError} />}
                </GuestRoute>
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
  return { identity, location, reportError };
}

function emailField() {
  return screen.getByRole('textbox', { name: 'Correo electrónico' });
}

function sendButton() {
  return screen.getByRole('button', { name: 'Enviar el enlace' });
}

/** Writes the address, and presses «Enviar el enlace» with the focus on it, as a person does. */
function send(email = EMAIL) {
  fireEvent.change(emailField(), { target: { value: email } });
  sendButton().focus();
  fireEvent.click(sendButton());
}

describe('ResetPasswordContainer', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('asks for the link for what was written, and says that a link is on its way', async () => {
    const { identity, reportError } = await openResetPassword();

    send();

    await screen.findByText(SENT, { exact: false });
    expect(identity.auth.sendPasswordResetEmail).toHaveBeenCalledExactlyOnceWith(EMAIL);
    expect(emailField()).toHaveProperty('value', EMAIL);
    expect(reportError).not.toHaveBeenCalled();
  });

  // AUTH-2: the identity resolves for an address without an account too, so the screen says the
  // same; and the throttle, which G2 gives no text on c8, says it too.
  it('says the same when Identity Platform stops the requests', async () => {
    const { identity } = await openResetPassword();
    identity.auth.sendPasswordResetEmail.mockRejectedValueOnce(
      new CodedError(CODES.IDENTITY_RESET_THROTTLED),
    );

    send();

    await screen.findByText(SENT, { exact: false });
  });

  it('puts an address with no shape of an email in its field, with the focus, and asks nothing', async () => {
    const { identity } = await openResetPassword();

    send('demo@');

    await screen.findByText('escribe el correo completo', { exact: false });
    expect(emailField().getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(emailField());
    expect(identity.auth.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it('gives the error without connection above the button, with what was written still there', async () => {
    const { identity, reportError } = await openResetPassword();
    identity.auth.sendPasswordResetEmail.mockRejectedValueOnce(
      new CodedError(CODES.IDENTITY_NETWORK_FAILED),
    );

    send();

    await screen.findByText('sin conexión', { exact: false });
    expect(emailField()).toHaveProperty('value', EMAIL);
    expect(document.activeElement).toBe(sendButton());
    expect(reportError).not.toHaveBeenCalled();
  });

  it('reports an unexpected failure with its code alone', async () => {
    const { identity, reportError } = await openResetPassword();
    identity.auth.sendPasswordResetEmail.mockRejectedValueOnce(new Error(`It broke for ${EMAIL}`));

    send();

    await screen.findByText('algo ha fallado por nuestra parte', { exact: false });
    expect(reportError).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ code: CODES.IDENTITY_RESET_EMAIL_FAILED }),
    );
  });

  // c3's rule, on c8: a second press, or Enter in the field, while it sends, sends nothing.
  it('sends once while it sends, and again once it has answered', async () => {
    const { identity } = await openResetPassword();
    let answer: () => void = () => undefined;
    identity.auth.sendPasswordResetEmail.mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );

    act(() => {
      send();
      fireEvent.click(sendButton());
    });
    expect(sendButton().getAttribute('aria-disabled')).toBe('true');
    await act(async () => {
      answer();
      await settle();
    });
    send();
    await act(settle);

    expect(identity.auth.sendPasswordResetEmail).toHaveBeenCalledTimes(2);
  });

  // The person left c8 while it asked, as with «Volver a iniciar sesión».
  it('changes nothing once the person has left the screen', async () => {
    const { identity, location, reportError } = await openResetPassword();
    let fail: () => void = () => undefined;
    identity.auth.sendPasswordResetEmail.mockReturnValueOnce(
      new Promise((_resolve, reject) => {
        fail = () => {
          reject(new Error('late'));
        };
      }),
    );
    send();

    act(() => {
      location.navigate('/');
    });
    await act(async () => {
      fail();
      await settle();
    });

    expect(screen.getByText('Home')).toBeDefined();
    expect(reportError).toHaveBeenCalledOnce();
  });
});
