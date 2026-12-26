import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Router, Switch } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { RequireSession } from '../../../src/app/route-guard';
import {
  markChangeAliasOpenedFromSettings,
  peekSavedAlias,
  wasChangeAliasOpenedFromSettings,
} from '../../../src/features/change-alias/alias-state';
import { ChangeAliasContainer } from '../../../src/features/change-alias/change-alias-container';
import { createApiClient } from '../../../src/shared/api/client';
import { CODES } from '../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession } from '../../../src/shared/session/session';
import { SessionProvider } from '../../../src/shared/session/session-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';
import { fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

/** `GET /me` of an account that can change its alias, as the API gives it (ADR-0011). */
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

/** The API: `GET /me` gives the account, and `PATCH /me/alias` is what the test says. */
function api(patch: Answer, account: object = ACCOUNT): Answer {
  return (request) =>
    request.method === 'GET' ? Promise.resolve(Response.json(account)) : patch(request);
}

const refusal = (statusCode: number, code: string) =>
  Promise.resolve(Response.json({ statusCode, code }, { status: statusCode }));

/** c11 at its address, as the app has it: behind `RequireSession`, with a verified person. */
async function openChangeAlias(answer: Answer = api(() => refusal(500, 'X'))) {
  const fetch = vi.fn<Answer>(answer);
  vi.stubGlobal('fetch', fetch);
  const identity = fakeIdentity();
  const session = createSession(() => Promise.resolve(identity.auth));
  const client = createApiClient('http://api.test', session);
  const reportError = vi.fn<ReportHandledError>();
  const location = memoryLocation({ path: '/settings/alias', record: true });
  render(
    <AppIntlProvider>
      <SessionProvider session={session}>
        <Router hook={location.hook}>
          <ScreenFocus>
            <Switch>
              <Route path="/settings/alias">
                <RequireSession>
                  <ChangeAliasContainer client={client} reportError={reportError} />
                </RequireSession>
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
  await screen.findByRole('textbox', { name: 'Alias' });
  return { identity, session, location, reportError, fetch };
}

const field = () => screen.getByRole('textbox', { name: 'Alias' });
const saveButton = () => screen.getByRole('button', { name: 'Guardar el alias' });
const cancelButton = () => screen.getByRole('button', { name: 'Cancelar' });

function write(text: string) {
  fireEvent.change(field(), { target: { value: text } });
}

/** The alert that has a message: the page keeps the empty ones of its states, to announce them. */
function shownAlert() {
  const shown = screen.getAllByRole('alert').filter((alert) => alert.textContent !== '');
  expect(shown).toHaveLength(1);
  return shown[0] as HTMLElement;
}

/** The requests that are not `GET /me`, with their bodies. */
function patches(fetch: ReturnType<typeof vi.fn<Answer>>) {
  return fetch.mock.calls.map(([request]) => request).filter((request) => request.method !== 'GET');
}

// G2 § 15, c11 (D-ALIASCHANGE, D-ALIASFREQ, D-READMEALIASWEB): the notice, the field, «Guardar el
// alias» and «Cancelar», which goes back to c10 with «Hecho:» once the alias is saved.
describe('ChangeAliasContainer', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('shows the title, the notice with the alias of now, the field with its help and the buttons', async () => {
    await openChangeAlias();

    expect(screen.getByRole('heading', { level: 1, name: 'Cambiar el alias' })).toBeDefined();
    const notice = screen.getByText(/quedará retirado para siempre/);
    expect(
      within(notice.closest('[role="status"]') as HTMLElement).getByText('Aviso:'),
    ).toBeDefined();
    expect(notice.textContent).toContain('tu alias de ahora, @maria, quedará retirado');
    expect(field()).toHaveProperty('value', '');
    expect(field().getAttribute('maxlength')).toBe('24');
    expect(screen.getByText(/Podrás cambiarlo una vez cada 30 días/)).toBeDefined();
    expect(saveButton()).toBeDefined();
    expect(cancelButton()).toBeDefined();
    // The notice comes before the field, as G2 draws it.
    expect(notice.compareDocumentPosition(field()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('asks for the account once, with GET /me, and sends nothing yet', async () => {
    const { fetch } = await openChangeAlias();

    expect(fetch).toHaveBeenCalledOnce();
    expect(fetch.mock.calls[0]?.[0].method).toBe('GET');
  });

  describe('while the account has not arrived, or cannot be read', () => {
    it('shows only the title and «Cancelar» while it arrives', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(() => new Promise(() => undefined)),
      );
      const identity = fakeIdentity();
      const session = createSession(() => Promise.resolve(identity.auth));
      const client = createApiClient('http://api.test', session);
      const location = memoryLocation({ path: '/settings/alias' });
      render(
        <AppIntlProvider>
          <SessionProvider session={session}>
            <Router hook={location.hook}>
              <ScreenFocus>
                <RequireSession>
                  <ChangeAliasContainer client={client} />
                </RequireSession>
              </ScreenFocus>
            </Router>
          </SessionProvider>
        </AppIntlProvider>,
      );
      await act(settle);
      act(() => {
        identity.emit(fakeUser());
      });

      await screen.findByRole('heading', { level: 1, name: 'Cambiar el alias' });
      expect(screen.queryByRole('textbox')).toBeNull();
      expect(cancelButton()).toBeDefined();
    });

    it('says that there is no connection, with «Cancelar» still there', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
      );
      const identity = fakeIdentity();
      const session = createSession(() => Promise.resolve(identity.auth));
      const client = createApiClient('http://api.test', session);
      const location = memoryLocation({ path: '/settings/alias' });
      render(
        <AppIntlProvider>
          <SessionProvider session={session}>
            <Router hook={location.hook}>
              <ScreenFocus>
                <RequireSession>
                  <ChangeAliasContainer client={client} />
                </RequireSession>
              </ScreenFocus>
            </Router>
          </SessionProvider>
        </AppIntlProvider>,
      );
      await act(settle);
      act(() => {
        identity.emit(fakeUser());
      });

      await screen.findByText(OFFLINE, { exact: false });
      expect(within(shownAlert()).getByText('Error:')).toBeDefined();
      expect(screen.queryByRole('textbox')).toBeNull();
      expect(cancelButton()).toBeDefined();
    });
  });

  describe('«Cancelar»', () => {
    it('opened directly, goes to c10 in place of c11, with nothing sent and no «Hecho:»', async () => {
      const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
      const { fetch, location } = await openChangeAlias();
      write('marta');

      fireEvent.click(cancelButton());

      await screen.findByText('Settings screen');
      expect(patches(fetch)).toHaveLength(0);
      expect(location.history).toEqual(['/settings']);
      expect(back).not.toHaveBeenCalled();
      expect(peekSavedAlias()).toBeUndefined();
    });

    it('opened from Ajustes, goes back in the history, with nothing sent and no «Hecho:»', async () => {
      const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
      markChangeAliasOpenedFromSettings();
      const { fetch, location } = await openChangeAlias();
      write('marta');

      fireEvent.click(cancelButton());

      expect(back).toHaveBeenCalledTimes(1);
      expect(patches(fetch)).toHaveLength(0);
      expect(location.history).toEqual(['/settings/alias']);
      expect(peekSavedAlias()).toBeUndefined();
    });

    it('clears the mark when it opens, so that a later direct visit does not go back', async () => {
      const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
      markChangeAliasOpenedFromSettings();
      await openChangeAlias();
      expect(wasChangeAliasOpenedFromSettings()).toBe(false);
      cleanup();

      await openChangeAlias();
      fireEvent.click(cancelButton());

      await screen.findByText('Settings screen');
      expect(back).not.toHaveBeenCalled();
    });
  });

  describe('the rules of the alias, checked before sending', () => {
    it.each([
      ['ab', 'el alias necesita al menos 3 caracteres.'],
      ['marta..lopez', 'el punto no puede ir al principio ni al final'],
      ['.marta', 'el punto no puede ir al principio ni al final'],
      ['mar ta', 'el alias solo puede llevar letras'],
      ['cocotta_x', 'ese alias está reservado'],
      ['admin', 'ese alias está reservado'],
    ])('says why «%s» is not valid, in the field, and sends nothing', async (text, message) => {
      const { fetch } = await openChangeAlias();
      write(text);

      fireEvent.click(saveButton());

      await screen.findByText(message, { exact: false });
      expect(field().getAttribute('aria-invalid')).toBe('true');
      // The field takes the focus in an effect, after the message is on the page.
      await waitFor(() => {
        expect(document.activeElement).toBe(field());
      });
      expect(patches(fetch)).toHaveLength(0);
    });

    it('writes the alias in lowercase, and sends it so (D-ALIASLOWER)', async () => {
      const { fetch } = await openChangeAlias(api(() => Promise.resolve(Response.json(ACCOUNT))));

      write('Marta_L');
      expect(field()).toHaveProperty('value', 'marta_l');
      fireEvent.click(saveButton());

      await screen.findByText('Settings screen');
      expect(await patches(fetch)[0]?.clone().json()).toEqual({ alias: 'marta_l' });
    });
  });

  describe('saving it', () => {
    it('sends PATCH /me/alias, and goes to c10 in place of c11, handing the alias over in memory', async () => {
      const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
      const { fetch, location } = await openChangeAlias(
        api(() => Promise.resolve(Response.json({ ...ACCOUNT, alias: 'marta' }))),
      );
      write('marta');

      fireEvent.click(saveButton());

      await screen.findByText('Settings screen');
      const [request] = patches(fetch);
      expect(request?.method).toBe('PATCH');
      expect(new URL(request?.url ?? '').pathname).toBe('/me/alias');
      expect(await request?.clone().json()).toEqual({ alias: 'marta' });
      // In place of c11 in the history, and the alias in memory, never in the address.
      expect(location.history).toEqual(['/settings']);
      expect(location.state).toBeNull();
      expect(back).not.toHaveBeenCalled();
      expect(peekSavedAlias()).toBe('marta');
    });

    it('opened from Ajustes, goes back in the history after handing the alias over', async () => {
      const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
      markChangeAliasOpenedFromSettings();
      const { fetch, location } = await openChangeAlias(
        api(() => Promise.resolve(Response.json({ ...ACCOUNT, alias: 'marta' }))),
      );
      write('marta');

      fireEvent.click(saveButton());

      await waitFor(() => {
        expect(back).toHaveBeenCalledTimes(1);
      });
      expect(patches(fetch)).toHaveLength(1);
      expect(location.history).toEqual(['/settings/alias']);
      expect(peekSavedAlias()).toBe('marta');
    });

    it('does the same with the alias that the account already has: nothing changes, and it says done', async () => {
      await openChangeAlias(api(() => Promise.resolve(Response.json(ACCOUNT))));
      write('maria');

      fireEvent.click(saveButton());

      await screen.findByText('Settings screen');
      expect(peekSavedAlias()).toBe('maria');
    });

    it('keeps «Guardar el alias» inactive while it sends, and sends once', async () => {
      const { fetch } = await openChangeAlias(api(() => new Promise<Response>(() => undefined)));
      write('marta');

      fireEvent.click(saveButton());
      fireEvent.click(saveButton());
      fireEvent.submit(field().closest('form') as HTMLFormElement);
      await act(settle);

      expect(patches(fetch)).toHaveLength(1);
      expect(saveButton().getAttribute('aria-disabled')).toBe('true');
    });

    it('reports an answer outside the contract with its code, and says that it failed', async () => {
      const { reportError, location } = await openChangeAlias(
        api(() => Promise.resolve(Response.json({ alias: 'marta' }))),
      );
      write('marta');

      fireEvent.click(saveButton());

      await screen.findByText(SERVER, { exact: false });
      expect(reportError).toHaveBeenCalledOnce();
      expect(reportError.mock.calls[0]?.[0]).toMatchObject({ code: CODES.API_CONTRACT_MISMATCH });
      expect(location.history).toEqual(['/settings/alias']);
    });

    it('reports a success that is not JSON the same way', async () => {
      const { reportError } = await openChangeAlias(
        api(() => Promise.resolve(new Response('<html></html>', { status: 200 }))),
      );
      write('marta');

      fireEvent.click(saveButton());

      await screen.findByText(SERVER, { exact: false });
      expect(reportError.mock.calls[0]?.[0]).toMatchObject({ code: CODES.API_CONTRACT_MISMATCH });
    });
  });

  describe('what the API refuses', () => {
    it.each([
      ['ALIAS_INVALID_CHARACTERS', 400, 'el alias solo puede llevar letras'],
      ['ALIAS_TOO_SHORT', 400, 'el alias necesita al menos 3 caracteres.'],
      ['ALIAS_TOO_LONG', 400, 'el alias puede tener como mucho 24 caracteres.'],
      ['ALIAS_MISPLACED_DOT', 400, 'el punto no puede ir al principio'],
      ['ALIAS_RESERVED', 400, 'ese alias está reservado'],
      ['ALIAS_UNAVAILABLE', 409, 'ese alias no está disponible'],
    ])('%s is an error of the field, which takes the focus', async (code, status, message) => {
      await openChangeAlias(api(() => refusal(status, code)));
      write('marta');

      fireEvent.click(saveButton());

      await screen.findByText(message, { exact: false });
      expect(field().getAttribute('aria-invalid')).toBe('true');
      expect(field()).toHaveProperty('value', 'marta');
      await waitFor(() => {
        expect(document.activeElement).toBe(field());
      });
      expect(saveButton().getAttribute('aria-disabled')).toBeNull();
    });

    it('ALIAS_CHANGE_TOO_SOON says from which day, which GET /me gives', async () => {
      let reads = 0;
      const { location } = await openChangeAlias((request) => {
        if (request.method !== 'GET') return refusal(409, 'ALIAS_CHANGE_TOO_SOON');
        reads += 1;
        return Promise.resolve(
          Response.json(
            reads === 1
              ? ACCOUNT
              : { ...ACCOUNT, aliasChange: { allowed: false, firstAllowedOn: '2027-01-03' } },
          ),
        );
      });
      write('marta');

      fireEvent.click(saveButton());

      await screen.findByText(
        'todavía no puedes cambiar el alias: podrás a partir del 3 de enero de 2027.',
      );
      expect(within(shownAlert()).getByText('Error:')).toBeDefined();
      expect(location.history).toEqual(['/settings/alias']);
    });

    it('ALIAS_CHANGE_TOO_SOON with no day to give says that something failed', async () => {
      await openChangeAlias((request) =>
        request.method === 'GET'
          ? Promise.resolve(Response.json(ACCOUNT))
          : refusal(409, 'ALIAS_CHANGE_TOO_SOON'),
      );
      write('marta');

      fireEvent.click(saveButton());

      // The second read says that the alias can change today: there is no day to name.
      await screen.findByText(SERVER, { exact: false });
    });

    it('ALIAS_CHANGE_TOO_SOON says that there is no connection if the day cannot be read', async () => {
      let reads = 0;
      await openChangeAlias((request) => {
        if (request.method !== 'GET') return refusal(409, 'ALIAS_CHANGE_TOO_SOON');
        reads += 1;
        return reads === 1
          ? Promise.resolve(Response.json(ACCOUNT))
          : Promise.reject(new TypeError('Failed to fetch'));
      });
      write('marta');

      fireEvent.click(saveButton());

      await screen.findByText(OFFLINE, { exact: false });
    });

    // D-READMEALIASWEB: c11 opens as in any account, and the API refuses when it is saved.
    it('ACCOUNT_PROTECTED says that the alias of the test account cannot change', async () => {
      const { location } = await openChangeAlias(api(() => refusal(403, 'ACCOUNT_PROTECTED')));
      write('marta');

      fireEvent.click(saveButton());

      await screen.findByText('el alias de la cuenta de prueba no se puede cambiar.');
      expect(within(shownAlert()).getByText('Error:')).toBeDefined();
      expect(location.history).toEqual(['/settings/alias']);
      expect(saveButton().getAttribute('aria-disabled')).toBeNull();
    });

    it('says that there is no connection, with what was written still there', async () => {
      await openChangeAlias(api(() => Promise.reject(new TypeError('Failed to fetch'))));
      write('marta');

      fireEvent.click(saveButton());

      await screen.findByText(OFFLINE, { exact: false });
      expect(field()).toHaveProperty('value', 'marta');
      expect(within(shownAlert()).getByText('Error:')).toBeDefined();
    });

    it.each([
      [500, 'INTERNAL'],
      [403, 'EMAIL_NOT_VERIFIED'],
      [401, 'IDENTITY_TOKEN_REVOKED'],
    ])('says that something failed on our side after a %i %s', async (status, code) => {
      const { reportError } = await openChangeAlias(api(() => refusal(status, code)));
      write('marta');

      fireEvent.click(saveButton());

      await screen.findByText(SERVER, { exact: false });
      expect(reportError).not.toHaveBeenCalled();
    });

    it('reports a body that the API found invalid, which no field can fix, and says that it failed', async () => {
      const { reportError } = await openChangeAlias(
        api(() => refusal(400, 'REQUEST_BODY_INVALID')),
      );
      write('marta');

      fireEvent.click(saveButton());

      await screen.findByText(SERVER, { exact: false });
      expect(reportError.mock.calls[0]?.[0]).toMatchObject({
        code: CODES.API_CONTRACT_MISMATCH,
      });
    });

    it('lets the person send again after an error', async () => {
      let sends = 0;
      const { fetch } = await openChangeAlias(
        api(() => {
          sends += 1;
          return sends === 1
            ? refusal(409, 'ALIAS_UNAVAILABLE')
            : Promise.resolve(Response.json({ ...ACCOUNT, alias: 'marta2' }));
        }),
      );
      write('marta');
      fireEvent.click(saveButton());
      await screen.findByText('ese alias no está disponible', { exact: false });

      write('marta2');
      fireEvent.click(saveButton());

      await screen.findByText('Settings screen');
      expect(patches(fetch)).toHaveLength(2);
    });
  });

  // The person left c11 while it saved: the screen that closed sends nowhere and has nothing to change.
  it('changes nothing once the person has left the screen', async () => {
    let answer: (response: Response) => void = () => undefined;
    const { location } = await openChangeAlias(
      api(() => new Promise<Response>((resolve) => (answer = resolve))),
    );
    write('marta');
    fireEvent.click(saveButton());
    await act(settle);

    act(() => {
      location.navigate('/settings');
    });
    await act(async () => {
      answer(Response.json({ ...ACCOUNT, alias: 'marta' }));
      await settle();
    });

    expect(location.history).toEqual(['/settings/alias', '/settings']);
    expect(peekSavedAlias()).toBeUndefined();
  });
});
