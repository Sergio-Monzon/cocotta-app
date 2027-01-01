import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Router, Switch } from 'wouter';

import { RequireSession } from '../../../src/app/route-guard';
import { DeleteAccountContainer } from '../../../src/features/delete-account/delete-account-container';
import {
  confirmationState,
  DELETION_FROM_SETTINGS_STATE,
} from '../../../src/features/delete-account/delete-account-route';
import { createApiClient } from '../../../src/shared/api/client';
import { CODES } from '../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession } from '../../../src/shared/session/session';
import { SessionProvider } from '../../../src/shared/session/session-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';
import { fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

/** `GET /me` of an account, as the API gives it (ADR-0011). */
const ACCOUNT = {
  alias: 'maria',
  emailVerified: true,
  timeZone: 'Europe/Madrid',
  pendingTimeZone: null,
  onboardingAnswer: 'diario',
  aliasChange: { allowed: true, firstAllowedOn: '2026-12-01' },
  accessibility: null,
  avatar: { kind: 'initial' },
};

const OFFLINE = 'sin conexión. Lo que has escrito sigue aquí';
const SERVER = 'algo ha fallado por nuestra parte. Vuelve a intentarlo en un rato.';

type Answer = (request: Request) => Promise<Response>;

/**
 * c13 at its address, as the app has it: behind `RequireSession`, with a verified person, in the
 * browser's own history, whose entry has `state`.
 */
async function openDeletion({ answer, state = null }: { answer?: Answer; state?: unknown } = {}) {
  const fetch = vi.fn<Answer>(answer ?? (() => Promise.resolve(Response.json(ACCOUNT))));
  vi.stubGlobal('fetch', fetch);
  window.history.replaceState(state, '', '/settings/delete-account');
  const identity = fakeIdentity();
  const session = createSession(() => Promise.resolve(identity.auth));
  const client = createApiClient('http://api.test', session);
  const reportError = vi.fn<ReportHandledError>();
  render(
    <AppIntlProvider>
      <SessionProvider session={session}>
        <Router>
          <ScreenFocus>
            <Switch>
              <Route path="/settings/delete-account">
                <RequireSession>
                  <DeleteAccountContainer client={client} reportError={reportError} />
                </RequireSession>
              </Route>
              <Route path="/settings/delete-account/confirm">
                <p>Confirmation screen</p>
              </Route>
              <Route path="/settings">
                <p>Settings screen</p>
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
  return { fetch, reportError };
}

const backButton = () => screen.getByRole('button', { name: 'Volver' });
const continueButton = () => screen.getByRole('button', { name: 'Continuar' });

/** Whether `first` comes before `second` in the page. */
function before(first: Node, second: Node): boolean {
  return (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

// G2 § 15, c13, the first step of deleting the account (D-DELETE, AUTH-3): what will happen, in a
// list, «Aviso: no se puede deshacer.», «Volver» (neutral) and «Continuar» (serious). A serious
// surface: nothing is sent from here.
describe('DeleteAccountContainer', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.history.replaceState(null, '', '/');
  });

  it('shows the title, the lead, the six effects with the alias, the notice and the two buttons', async () => {
    await openDeletion();

    const effects = await screen.findByRole('list');
    expect(screen.getByRole('heading', { level: 1, name: 'Borrar la cuenta' })).toBeDefined();
    expect(screen.getByText('Antes de seguir, esto es lo que pasará:')).toBeDefined();
    expect(
      within(effects)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      'Borramos tu cuenta y lo que guardaste en ella: tu correo y tus ajustes.',
      'Borramos también tus recetas privadas, con sus fotos.',
      'Borramos también tus marcas de cocinada.',
      'Tus recetas públicas se quedan en Cocotta, con su foto, a nombre de «Usuario eliminado». Si no quieres que se queden, bórralas o hazlas privadas antes de seguir.',
      'Tu alias, @maria, queda retirado para siempre: nadie podrá usarlo, tampoco tú.',
      'Lo que elegiste en Accesibilidad se queda en este dispositivo.',
    ]);
    const notice = screen
      .getAllByRole('status')
      .find((status) => status.textContent === 'Aviso: no se puede deshacer.');
    expect(notice).toBeDefined();
    // G2 § 15, «Accesibilidad»: the notice is read after the list and before the buttons, «Volver»
    // first, as G2 draws them.
    expect(before(effects, notice as HTMLElement)).toBe(true);
    expect(before(notice as HTMLElement, backButton())).toBe(true);
    expect(before(backButton(), continueButton())).toBe(true);
  });

  it('asks for the account once, with GET /me, and sends nothing else', async () => {
    const { fetch } = await openDeletion();

    await screen.findByRole('list');
    expect(fetch).toHaveBeenCalledOnce();
    const request = fetch.mock.calls[0]?.[0];
    expect(request?.method).toBe('GET');
    expect(new URL(request?.url ?? '').pathname).toBe('/me');
  });

  describe('while the account has not arrived, or cannot be read', () => {
    it('shows only the title and «Volver» while it arrives', async () => {
      await openDeletion({ answer: () => new Promise(() => undefined) });

      expect(screen.getByRole('heading', { level: 1, name: 'Borrar la cuenta' })).toBeDefined();
      expect(backButton()).toBeDefined();
      expect(screen.queryByRole('list')).toBeNull();
      expect(screen.queryByText('Antes de seguir, esto es lo que pasará:')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Continuar' })).toBeNull();
    });

    it('says that there is no connection, with «Volver» still there and no way on', async () => {
      await openDeletion({ answer: () => Promise.reject(new TypeError('Failed to fetch')) });

      await screen.findByText(OFFLINE, { exact: false });
      expect(backButton()).toBeDefined();
      expect(screen.queryByRole('list')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Continuar' })).toBeNull();
    });

    it('says that something failed on our side after an error answer', async () => {
      await openDeletion({
        answer: () => Promise.resolve(Response.json({ statusCode: 500 }, { status: 500 })),
      });

      await screen.findByText(SERVER, { exact: false });
      expect(screen.queryByRole('button', { name: 'Continuar' })).toBeNull();
    });

    it('reports an answer outside the contract with its code', async () => {
      const { reportError } = await openDeletion({
        answer: () => Promise.resolve(Response.json({ alias: 42 })),
      });

      await screen.findByText(SERVER, { exact: false });
      expect(reportError).toHaveBeenCalledOnce();
      expect(reportError.mock.calls[0]?.[0]).toMatchObject({ code: CODES.API_CONTRACT_MISMATCH });
    });
  });

  describe('«Volver»', () => {
    it('opened from Ajustes, goes back in the history, so that Ajustes is not added again', async () => {
      const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
      const { fetch } = await openDeletion({ state: DELETION_FROM_SETTINGS_STATE });
      await screen.findByRole('list');

      fireEvent.click(backButton());

      expect(back).toHaveBeenCalledOnce();
      expect(window.location.pathname).toBe('/settings/delete-account');
      expect(fetch).toHaveBeenCalledOnce();
    });

    it('opened another way, puts Ajustes in place of c13 in the history', async () => {
      const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
      await openDeletion();
      await screen.findByRole('list');
      const length = window.history.length;

      fireEvent.click(backButton());

      await screen.findByText('Settings screen');
      expect(window.location.pathname).toBe('/settings');
      expect(window.history.length).toBe(length);
      expect(back).not.toHaveBeenCalled();
    });

    it('works while the account has not arrived', async () => {
      await openDeletion({ answer: () => new Promise(() => undefined) });

      fireEvent.click(backButton());

      await screen.findByText('Settings screen');
    });
  });

  describe('«Continuar»', () => {
    it('opens c14 as a new entry, marked as opened from c13 opened from Ajustes', async () => {
      const { fetch } = await openDeletion({ state: DELETION_FROM_SETTINGS_STATE });
      await screen.findByRole('list');
      const length = window.history.length;

      fireEvent.click(continueButton());

      await screen.findByText('Confirmation screen');
      expect(window.location.pathname).toBe('/settings/delete-account/confirm');
      expect(window.history.length).toBe(length + 1);
      expect(window.history.state).toEqual(confirmationState(true));
      expect(fetch).toHaveBeenCalledOnce();
    });

    it('marks c14 as opened from c13 alone when c13 was not opened from Ajustes', async () => {
      await openDeletion();
      await screen.findByRole('list');

      fireEvent.click(continueButton());

      await screen.findByText('Confirmation screen');
      expect(window.history.state).toEqual(confirmationState(false));
    });
  });
});
