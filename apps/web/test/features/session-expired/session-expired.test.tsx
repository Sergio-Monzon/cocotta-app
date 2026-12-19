import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Router, Switch } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { ExpiredSessionGate, GuestRoute, RequireSession } from '../../../src/app/route-guard';
import { SessionExpiredContainer } from '../../../src/features/session-expired/session-expired-container';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { emptyDraft } from '../../../src/features/recipes/recipe-draft';
import {
  forgetAllUnsaved,
  keepUnsaved,
  unsavedRecipes,
} from '../../../src/features/recipes/unsaved-recipes';
import { createSession } from '../../../src/shared/session/session';
import { SessionProvider } from '../../../src/shared/session/session-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';
import { FAKE_UID, fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

const TITLE = 'Tu sesión ha caducado';
const TEXT =
  'Para seguir, inicia sesión otra vez. Si estabas escribiendo algo, puede que no se haya guardado.';
const SIGN_IN_AGAIN = 'Iniciar sesión otra vez';

/**
 * The page at `path`, as the app has it, with the session of a person whose session the API has
 * just refused: c15 behind its gate, and stand-ins for the screens under it, c1 among them.
 */
async function openRefused(path: string) {
  const identity = fakeIdentity();
  const session = createSession(() => Promise.resolve(identity.auth));
  const reportError = vi.fn<ReportHandledError>();
  const location = memoryLocation({ path, record: true });
  render(
    <AppIntlProvider>
      <SessionProvider session={session}>
        <Router hook={location.hook}>
          <ScreenFocus>
            <ExpiredSessionGate expired={<SessionExpiredContainer reportError={reportError} />}>
              <Switch>
                <Route path="/sign-in">
                  <GuestRoute>{() => <p>Sign-in screen</p>}</GuestRoute>
                </Route>
                <Route path="/settings">
                  <RequireSession>
                    <p>Settings</p>
                  </RequireSession>
                </Route>
                <Route path="/">
                  <p>Home</p>
                </Route>
              </Switch>
            </ExpiredSessionGate>
          </ScreenFocus>
        </Router>
      </SessionProvider>
    </AppIntlProvider>,
  );
  await act(settle);
  const person = fakeUser();
  act(() => {
    identity.emit(person);
  });
  act(() => {
    session.expire(person);
  });
  return { identity, session, location, reportError };
}

function signInAgainButton() {
  return screen.getByRole('button', { name: SIGN_IN_AGAIN });
}

// G2 § 15, c15, «Sesión caducada»: the API answered 401 to the person still signed in (ADR-0011).
describe('SessionExpiredContainer', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows its title, its text and «Iniciar sesión otra vez» in place of the screen', async () => {
    const { location } = await openRefused('/settings');

    expect(screen.getByRole('heading', { level: 1, name: TITLE })).toBeDefined();
    expect(screen.getByText(TEXT)).toBeDefined();
    expect(signInAgainButton()).toBeDefined();
    expect(screen.queryByText('Settings')).toBeNull();
    expect(location.history).toEqual(['/settings']);
  });

  // G2 § 15, «Accesibilidad», and WCAG 2.4.3: nothing that the person did brought c15, so its title
  // takes the focus, for a screen reader to start there.
  it('gives the focus to its title', async () => {
    await openRefused('/settings');

    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: TITLE }));
  });

  // «Iniciar sesión otra vez» leads to c1 and, afterwards, back to the screen (G2 § 15, «El
  // recorrido»). It signs out first: c1 sends whoever is signed in home.
  it('signs out, and then opens c1 with the way back to the screen', async () => {
    keepUnsaved(FAKE_UID, { key: 'a', recipeId: null, draft: emptyDraft() });
    const { identity, session, location } = await openRefused('/settings?section=cuenta');

    fireEvent.click(signInAgainButton());

    await screen.findByText('Sign-in screen');
    expect(identity.auth.signOut).toHaveBeenCalledOnce();
    expect(session.state()).toEqual({ status: 'signed-out' });
    expect(location.history.at(-1)).toBe('/sign-in?next=%2Fsettings%3Fsection%3Dcuenta');
    expect(screen.queryByRole('heading', { level: 1, name: TITLE })).toBeNull();
    // D-FORMRECOVERY: what they were writing is what they come back for.
    expect(unsavedRecipes(FAKE_UID)).toHaveLength(1);
    forgetAllUnsaved(FAKE_UID);
  });

  it('opens c1 alone from the home page, which is where c1 goes anyway', async () => {
    const { location } = await openRefused('/');

    fireEvent.click(signInAgainButton());

    await screen.findByText('Sign-in screen');
    expect(location.history.at(-1)).toBe('/sign-in');
  });

  it('sends nothing more on a second press while it signs out', async () => {
    const { identity } = await openRefused('/settings');
    identity.auth.signOut.mockReturnValueOnce(new Promise<void>(() => undefined));

    fireEvent.click(signInAgainButton());
    fireEvent.click(signInAgainButton());
    await act(settle);

    expect(identity.auth.signOut).toHaveBeenCalledOnce();
    expect(signInAgainButton().getAttribute('aria-disabled')).toBe('true');
  });

  // Signing out only clears what the SDK keeps on this device, so a failure is a bug: Sentry gets
  // its code, and the person sees the error of the catalog and may try again.
  it('stays, with the error, when it cannot sign out, and reports it with its code alone', async () => {
    const { identity, location, reportError } = await openRefused('/settings');
    identity.auth.signOut.mockRejectedValueOnce(new CodedError(CODES.IDENTITY_SIGN_OUT_FAILED));

    fireEvent.click(signInAgainButton());

    await screen.findByText('algo ha fallado por nuestra parte', { exact: false });
    expect(screen.getByRole('alert').textContent).toBe(
      'Error: algo ha fallado por nuestra parte. Vuelve a intentarlo en un rato.',
    );
    await waitFor(() => {
      expect(reportError).toHaveBeenCalledOnce();
    });
    expect(reportError.mock.calls[0]?.[0]).toMatchObject({ code: CODES.IDENTITY_SIGN_OUT_FAILED });
    expect(signInAgainButton().getAttribute('aria-disabled')).toBeNull();
    expect(location.history).toEqual(['/settings']);
  });
});
