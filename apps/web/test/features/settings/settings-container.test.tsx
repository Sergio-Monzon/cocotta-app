import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Router, Switch } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { GuestRoute, RequireSession } from '../../../src/app/route-guard';
import { SettingsContainer } from '../../../src/features/settings/settings-container';
import { arrivedSignedOut } from '../../../src/features/sign-in/return-path';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession } from '../../../src/shared/session/session';
import { SessionProvider } from '../../../src/shared/session/session-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';
import { fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

/** Ajustes at its address, as the app has it: behind `RequireSession`, with a verified person. */
async function openSettings() {
  const identity = fakeIdentity();
  const session = createSession(() => Promise.resolve(identity.auth));
  const reportError = vi.fn<ReportHandledError>();
  const location = memoryLocation({ path: '/settings', record: true });
  render(
    <AppIntlProvider>
      <SessionProvider session={session}>
        <Router hook={location.hook}>
          <ScreenFocus>
            <Switch>
              <Route path="/settings">
                <RequireSession>
                  <SettingsContainer reportError={reportError} />
                </RequireSession>
              </Route>
              <Route path="/sign-in">
                <GuestRoute>{() => <p>Sign-in screen</p>}</GuestRoute>
              </Route>
            </Switch>
          </ScreenFocus>
        </Router>
      </SessionProvider>
    </AppIntlProvider>,
  );
  await act(settle);
  act(() => {
    identity.emit(fakeUser());
  });
  return { identity, session, location, reportError };
}

function signOutButton() {
  return screen.getByRole('button', { name: 'Cerrar sesión' });
}

// G2 § 15, c10, as D-SETTINGSMIN leaves it in T10: the title «Ajustes» and only the section
// «Cuenta», with «Cerrar sesión» and its help. T12 adds the other four, and T13 «Borrar la cuenta».
describe('SettingsContainer', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows «Ajustes» and its section «Cuenta», with «Cerrar sesión» and its help', async () => {
    await openSettings();

    expect(screen.getByRole('heading', { level: 1, name: 'Ajustes' })).toBeDefined();
    const section = screen.getByRole('heading', { level: 2, name: 'Cuenta' });
    const help = screen.getByText(
      'Solo en este dispositivo: en los demás, la sesión sigue abierta.',
    );
    expect(signOutButton().getAttribute('aria-describedby')).toBe(help.id);
    // The section, its button and its help, in the order of G2: help under the button.
    expect(
      section.compareDocumentPosition(signOutButton()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      signOutButton().compareDocumentPosition(help) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual([
      'Ajustes',
      'Cuenta',
    ]);
  });

  // D-AUTHEXTRA: on this device. c1 then says so, from the state of the history, not the address.
  it('signs out, and opens c1 with the signal of the state of the history', async () => {
    const { identity, session, location } = await openSettings();

    fireEvent.click(signOutButton());

    await screen.findByText('Sign-in screen');
    expect(identity.auth.signOut).toHaveBeenCalledOnce();
    expect(session.state()).toEqual({ status: 'signed-out' });
    expect(location.history.at(-1)).toBe('/sign-in');
    expect(arrivedSignedOut(location.state)).toBe(true);
  });

  it('keeps «Cerrar sesión» inactive while it signs out, and signs out once', async () => {
    const { identity } = await openSettings();
    identity.auth.signOut.mockReturnValueOnce(new Promise<void>(() => undefined));

    fireEvent.click(signOutButton());
    fireEvent.click(signOutButton());
    await act(settle);

    expect(identity.auth.signOut).toHaveBeenCalledOnce();
    expect(signOutButton().getAttribute('aria-disabled')).toBe('true');
  });

  it('shows the error of our side when it cannot sign out, and reports it with its code', async () => {
    const { identity, location, reportError } = await openSettings();
    identity.auth.signOut.mockRejectedValueOnce(new CodedError(CODES.IDENTITY_SIGN_OUT_FAILED));

    fireEvent.click(signOutButton());

    await screen.findByText('algo ha fallado', { exact: false });
    expect(within(screen.getByRole('alert')).getByText('Error:')).toBeDefined();
    await waitFor(() => {
      expect(reportError).toHaveBeenCalledOnce();
    });
    expect(reportError.mock.calls[0]?.[0]).toMatchObject({
      code: CODES.IDENTITY_SIGN_OUT_FAILED,
    });
    expect(signOutButton().getAttribute('aria-disabled')).toBeNull();
    expect(location.history).toEqual(['/settings']);
  });
});
