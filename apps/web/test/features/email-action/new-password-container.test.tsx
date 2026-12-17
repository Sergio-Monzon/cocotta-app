import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
import { FAKE_EMAIL, fakeIdentity, settle } from '../../shared/session/fake-identity';

const CODE = 'oob-code-sentinel-5a4b3c';
const PASSWORD = 'tomate azul lunes cuchara';

/**
 * c9 with a link to reset the password, as `EmailLinkRoute` hands it over, in `StrictMode`, as
 * `main.tsx` renders the page. The test decides what the identity answers before it opens.
 */
async function openLink(
  prepare: (identity: ReturnType<typeof fakeIdentity>) => void = () => undefined,
) {
  const identity = fakeIdentity();
  prepare(identity);
  const session = createSession(() => Promise.resolve(identity.auth));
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
                    link={{ mode: 'resetPassword', code: CODE }}
                    client={createApiClient('http://api.test', session)}
                    reportError={reportError}
                  />
                </Route>
                <Route path="/">
                  <p>Home</p>
                </Route>
              </Switch>
            </ScreenFocus>
          </Router>
        </SessionProvider>
      </AppIntlProvider>
    </StrictMode>,
  );
  await act(settle);
  return { identity, location, reportError };
}

function passwordField() {
  return screen.getByLabelText('Contraseña nueva', { selector: 'input' });
}

function saveButton() {
  return screen.getByRole('button', { name: 'Guardar la contraseña' });
}

/** Writes the new password, and presses «Guardar la contraseña» with the focus on it. */
function save(password = PASSWORD) {
  fireEvent.change(passwordField(), { target: { value: password } });
  saveButton().focus();
  fireEvent.click(saveButton());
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

/** The one error reported, which must be its code and nothing else: no cause, code or password. */
function reportedCode(reportError: ReturnType<typeof vi.fn<ReportHandledError>>): string {
  expect(reportError).toHaveBeenCalledOnce();
  const [error] = reportError.mock.calls[0] ?? [];
  expect(error).toBeInstanceOf(CodedError);
  expect(error?.cause).toBeUndefined();
  const everything = JSON.stringify(error, Object.getOwnPropertyNames(error));
  expect(everything).not.toContain(CODE);
  expect(everything).not.toContain(PASSWORD);
  return error?.message ?? '';
}

// G2 § 15, c9 and «El recorrido»: the link checks its code, asks for the new password, and leads to
// c1 once it is saved. The code lives in memory only; the password goes from the form to the SDK.
describe('c9 with a link to reset the password', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('says that it checks the link while Identity Platform answers, once', async () => {
    const answer = later<string>();
    const { identity } = await openLink((id) => {
      id.auth.checkPasswordResetCode.mockReturnValueOnce(answer.promise);
    });

    expect(screen.getByRole('heading', { level: 1, name: 'El enlace del correo' })).toBeDefined();
    expect(screen.getByText('comprobando el enlace…', { exact: false })).toBeDefined();
    expect(identity.auth.checkPasswordResetCode).toHaveBeenCalledExactlyOnceWith(CODE);
  });

  it('asks for the new password once the link serves, with its title in focus', async () => {
    await openLink();

    const title = await screen.findByRole('heading', {
      level: 1,
      name: 'Elige una contraseña nueva',
    });
    expect(document.activeElement).toBe(title);
    expect(passwordField()).toBeDefined();
  });

  it('shows the error state of a link that no longer serves, with «Pedir otro enlace»', async () => {
    const { reportError } = await openLink((id) => {
      id.auth.checkPasswordResetCode.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_ACTION_CODE_REJECTED),
      );
    });

    await screen.findByText('este enlace ya no sirve', { exact: false });
    expect(screen.getByRole('link', { name: 'Pedir otro enlace' }).getAttribute('href')).toBe(
      '/reset-password',
    );
    expect(reportError).not.toHaveBeenCalled();
  });

  it('says that it could not check the link without connection', async () => {
    await openLink((id) => {
      id.auth.checkPasswordResetCode.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_NETWORK_FAILED),
      );
    });

    await screen.findByText('sin conexión', { exact: false });
    expect(screen.getByRole('heading', { level: 1, name: 'El enlace del correo' })).toBeDefined();
    expect(screen.queryByRole('link', { name: 'Pedir otro enlace' })).toBeNull();
  });

  it('saves the new password with the code, and leads to c1 with the title in focus', async () => {
    const { identity, reportError } = await openLink();
    await screen.findByRole('heading', { level: 1, name: 'Elige una contraseña nueva' });

    save();

    await screen.findByText('ya tienes una contraseña nueva', { exact: false });
    expect(identity.auth.confirmPasswordReset).toHaveBeenCalledExactlyOnceWith(CODE, PASSWORD);
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
    expect(screen.getByRole('link', { name: 'Iniciar sesión' }).getAttribute('href')).toBe(
      '/sign-in',
    );
    expect(reportError).not.toHaveBeenCalled();
  });

  // D-PASSWORD15, before anything is sent.
  it('puts a short password in its field, with the focus, and sends nothing', async () => {
    const { identity } = await openLink();
    await screen.findByRole('heading', { level: 1, name: 'Elige una contraseña nueva' });

    save('catorce letras');

    await screen.findByText('necesita al menos 15 caracteres', { exact: false });
    expect(passwordField().getAttribute('aria-invalid')).toBe('true');
    expect(passwordField()).toHaveProperty('value', 'catorce letras');
    await waitFor(() => {
      expect(document.activeElement).toBe(passwordField());
    });
    expect(identity.auth.confirmPasswordReset).not.toHaveBeenCalled();
  });

  // D-PASSWORDWORDS, with the email that the code of the link gave (`demo@example.com`).
  it('refuses a password with the email of the link, and sends nothing', async () => {
    const { identity } = await openLink();
    await screen.findByRole('heading', { level: 1, name: 'Elige una contraseña nueva' });

    save(`una frase con ${FAKE_EMAIL.split('@')[0] ?? ''} dentro`);

    await screen.findByText('no puede contener «cocotta»', { exact: false });
    expect(identity.auth.confirmPasswordReset).not.toHaveBeenCalled();
  });

  // The code was used, as from another tab, while the form was open.
  it('shows the error state when the link stops serving at the last moment', async () => {
    const { identity } = await openLink();
    await screen.findByRole('heading', { level: 1, name: 'Elige una contraseña nueva' });
    identity.auth.confirmPasswordReset.mockRejectedValueOnce(
      new CodedError(CODES.IDENTITY_ACTION_CODE_REJECTED),
    );

    save();

    const title = await screen.findByRole('heading', { level: 1, name: 'El enlace del correo' });
    expect(document.activeElement).toBe(title);
    expect(screen.getByText('este enlace ya no sirve', { exact: false })).toBeDefined();
  });

  it('gives the error without connection above the button, with what was written still there', async () => {
    const { identity } = await openLink();
    await screen.findByRole('heading', { level: 1, name: 'Elige una contraseña nueva' });
    identity.auth.confirmPasswordReset.mockRejectedValueOnce(
      new CodedError(CODES.IDENTITY_NETWORK_FAILED),
    );

    save();

    await screen.findByText('sin conexión', { exact: false });
    expect(passwordField()).toHaveProperty('value', PASSWORD);
    expect(document.activeElement).toBe(saveButton());
  });

  // Any failure that is not the link, the password, the network or the throttle is a bug, which
  // Sentry receives as its code alone (R3-reporterror-unproved, from the review of T10.8).
  it('reports an unknown failure to check the link by its code alone', async () => {
    const { reportError } = await openLink((id) => {
      id.auth.checkPasswordResetCode.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_PASSWORD_RESET_FAILED),
      );
    });

    await screen.findByText('algo ha fallado por nuestra parte', { exact: false });
    expect(screen.getByRole('heading', { level: 1, name: 'El enlace del correo' })).toBeDefined();
    expect(reportedCode(reportError)).toBe(CODES.IDENTITY_PASSWORD_RESET_FAILED);
  });

  it('reports an unknown failure to save the new password by its code alone', async () => {
    const { identity, reportError } = await openLink();
    await screen.findByRole('heading', { level: 1, name: 'Elige una contraseña nueva' });
    identity.auth.confirmPasswordReset.mockRejectedValueOnce(
      new Error(`Something else with ${CODE} and ${PASSWORD}`),
    );

    save();

    await screen.findByText('algo ha fallado por nuestra parte', { exact: false });
    expect(passwordField()).toHaveProperty('value', PASSWORD);
    expect(reportedCode(reportError)).toBe(CODES.IDENTITY_PASSWORD_RESET_FAILED);
  });

  it('saves once while it saves, and again once it has answered', async () => {
    const { identity } = await openLink();
    await screen.findByRole('heading', { level: 1, name: 'Elige una contraseña nueva' });
    const answer = later<undefined>();
    identity.auth.confirmPasswordReset.mockReturnValueOnce(answer.promise);

    act(() => {
      save();
      fireEvent.click(saveButton());
    });
    expect(saveButton().getAttribute('aria-disabled')).toBe('true');
    await act(async () => {
      answer.reject(new CodedError(CODES.IDENTITY_NETWORK_FAILED));
      await settle();
    });
    save();
    await act(settle);

    expect(identity.auth.confirmPasswordReset).toHaveBeenCalledTimes(2);
  });

  // The person left c9 while it waited, as with «Cocotta» in the header.
  describe('once the person has left', () => {
    it('changes nothing when the check ends', async () => {
      const answer = later<string>();
      const { location } = await openLink((id) => {
        id.auth.checkPasswordResetCode.mockReturnValueOnce(answer.promise);
      });

      act(() => {
        location.navigate('/');
      });
      await act(async () => {
        answer.resolve(FAKE_EMAIL);
        await settle();
      });

      expect(screen.getByText('Home')).toBeDefined();
      expect(location.history).toEqual(['/auth/action', '/']);
    });

    it('changes nothing when the saving ends', async () => {
      const { identity, location } = await openLink();
      await screen.findByRole('heading', { level: 1, name: 'Elige una contraseña nueva' });
      const answer = later<undefined>();
      identity.auth.confirmPasswordReset.mockReturnValueOnce(answer.promise);
      save();

      act(() => {
        location.navigate('/');
      });
      await act(async () => {
        answer.resolve(undefined);
        await settle();
      });

      expect(screen.getByText('Home')).toBeDefined();
    });
  });
});
