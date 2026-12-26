import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Router, Switch } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { GuestRoute, RequireSession } from '../../../src/app/route-guard';
import { createAccessibilitySheetOpener } from '../../../src/features/accessibility-settings/accessibility-sheet-opener';
import { SettingsContainer } from '../../../src/features/settings/settings-container';
import {
  clearChangeAliasOpenedFromSettings,
  clearSavedAlias,
  handOverSavedAlias,
  peekSavedAlias,
  wasChangeAliasOpenedFromSettings,
} from '../../../src/features/change-alias/alias-state';
import {
  clearSavedAvatar,
  handOverSavedAvatar,
  peekSavedAvatar,
} from '../../../src/features/change-avatar/avatar-state';
import { openedFromSettings } from '../../../src/features/delete-account/delete-account-route';
import { arrivedSignedOut } from '../../../src/features/sign-in/return-path';
import { deviceZone } from '../../../src/features/sign-up/device-zone';
import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession } from '../../../src/shared/session/session';
import { SessionProvider } from '../../../src/shared/session/session-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';
import { fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

// The zone of the device, which the test sets: the one of the machine would make the tests depend on it.
// Only the zone of the device is faked; the name of a zone stays the one of `Intl`.
vi.mock('../../../src/features/sign-up/device-zone', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/features/sign-up/device-zone')>()),
  deviceZone: vi.fn(),
}));

/** `GET /me` of an account with an answer and no pending change, as the API gives it (ADR-0011). */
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

/** The public profile of an account that has published nothing. */
const NO_PROFILE = { statusCode: 404, code: 'PROFILE_NOT_FOUND' };

const OFFLINE = 'sin conexión. Lo que has escrito sigue aquí';
const SERVER = 'algo ha fallado por nuestra parte. Vuelve a intentarlo en un rato.';

/** The zone of the device that the test gives, with the name that `Intl` would give it. */
function deviceIs(id: string, name = 'hora del dispositivo') {
  vi.mocked(deviceZone).mockReturnValue({ id, name });
}

type Answer = (request: Request) => Promise<Response>;

/** Ajustes at its address, as the app has it: behind `RequireSession`, with a verified person. */
async function openSettings(
  answer: Answer = () => Promise.resolve(Response.json(ACCOUNT)),
  profile: Answer = () => Promise.resolve(Response.json(NO_PROFILE, { status: 404 })),
) {
  const fetch = vi.fn<Answer>(answer);
  vi.stubGlobal('fetch', (request: Request) =>
    request.url.endsWith('/public/profiles/maria') ? profile(request) : fetch(request),
  );
  const identity = fakeIdentity();
  const session = createSession(() => Promise.resolve(identity.auth));
  const client = createApiClient('http://api.test', session);
  const accessibilitySheet = createAccessibilitySheetOpener();
  const opened = vi.spyOn(accessibilitySheet, 'open');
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
                  <SettingsContainer
                    client={client}
                    reportError={reportError}
                    accessibilitySheet={accessibilitySheet}
                  />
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
  return { identity, session, location, reportError, fetch, opened };
}

/** Answers GET /me with the account, and PATCH /me as the test says. */
function api(patch: Answer, account: object = ACCOUNT): Answer {
  return (request) =>
    request.method === 'GET' ? Promise.resolve(Response.json(account)) : patch(request);
}

/** The alert that has a message: the page keeps the empty ones of its states, to announce them. */
function shownAlert() {
  const shown = screen.getAllByRole('alert').filter((alert) => alert.textContent !== '');
  expect(shown).toHaveLength(1);
  return shown[0] as HTMLElement;
}

function signOutButton() {
  return screen.getByRole('button', { name: 'Cerrar sesión' });
}

// G2 § 15, c10 and c12: «Ajustes», with the sections of T12 before «Cuenta», which keeps «Cerrar
// sesión» and its help, and «Borrar la cuenta» at its end (T13.3).
describe('SettingsContainer', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
    deviceIs('Europe/Madrid');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows its section «Cuenta», with «Cerrar sesión» and its help', async () => {
    await openSettings();

    expect(screen.getByRole('heading', { level: 1, name: 'Perfil' })).toBeDefined();
    const section = screen.getByRole('heading', { level: 3, name: 'Cuenta' });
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
    expect(within(shownAlert()).getByText('Error:')).toBeDefined();
    await waitFor(() => {
      expect(reportError).toHaveBeenCalledOnce();
    });
    expect(reportError.mock.calls[0]?.[0]).toMatchObject({
      code: CODES.IDENTITY_SIGN_OUT_FAILED,
    });
    expect(signOutButton().getAttribute('aria-disabled')).toBeNull();
    expect(location.history).toEqual(['/settings']);
  });

  // G2 § 15, c10: «Ajustes» and its five sections, in order, with «Cuenta» last («Borrar la cuenta»
  // at its end has no title of its own).
  it('shows its sections in the order of G2, once the account has arrived', async () => {
    await openSettings();

    await screen.findByRole('heading', { level: 1, name: '@maria' });
    expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual([
      '@maria',
      'Ajustes',
      'Tu imagen',
      'Alias',
      '¿Cómo sueles cocinar?',
      'Zona horaria',
      'Accesibilidad',
      'Cuenta',
    ]);
  });

  // u3 and u4 of M4: whose settings they are, on top.
  describe('the alias on top', () => {
    const title = () => screen.getByRole('heading', { level: 1 });

    it('is the title once it arrives, with its initial and the way to the public profile', async () => {
      const published = { alias: 'maria', avatar: { kind: 'initial' }, recipeCount: 2 };
      await openSettings(undefined, () => Promise.resolve(Response.json(published)));

      const link = await screen.findByRole('link', { name: 'Ver tu perfil público' });
      expect(link.getAttribute('href')).toBe('/@maria');
      expect(title().textContent).toBe('@maria');
      expect(document.title).toBe('@maria · Cocotta');
      expect(screen.queryByText(/Tendrás perfil público/)).toBeNull();
    });

    it('says when there will be a public profile, with no link to one that is not there', async () => {
      await openSettings();

      await screen.findByText('Tendrás perfil público cuando publiques una receta.');
      expect(screen.queryByRole('link', { name: 'Ver tu perfil público' })).toBeNull();
    });

    it('says neither when it cannot know, and the rest stays', async () => {
      await openSettings(undefined, () => Promise.resolve(Response.json({}, { status: 500 })));

      await screen.findByRole('heading', { level: 1, name: '@maria' });
      await act(settle);
      expect(screen.queryByText(/perfil público/)).toBeNull();
      expect(screen.getByRole('heading', { name: 'Zona horaria' })).toBeDefined();
    });

    it('is «Perfil» while the account has not arrived, and the same title keeps the focus', async () => {
      let arrive: (response: Response) => void = () => undefined;
      await openSettings(() => new Promise((resolve) => (arrive = resolve)));
      const before = title();
      expect(before.textContent).toBe('Perfil');
      before.focus();
      await act(settle);

      arrive(Response.json(ACCOUNT));

      await screen.findByRole('heading', { level: 1, name: '@maria' });
      expect(document.activeElement).toBe(title());
      expect(title()).toBe(before);
    });
  });

  it('asks for the account with GET /me, and only once', async () => {
    const { fetch } = await openSettings();

    await screen.findByRole('heading', { level: 1, name: '@maria' });
    expect(fetch).toHaveBeenCalledOnce();
    const request = fetch.mock.calls[0]?.[0];
    expect(request?.method).toBe('GET');
    expect(new URL(request?.url ?? '').pathname).toBe('/me');
  });

  // The account is not here yet: the page shows what does not depend on it, and «Cerrar sesión»
  // works, so that a slow API never leaves the person without a way out.
  it('shows only the title and «Cuenta» while the account has not arrived', async () => {
    await openSettings(() => new Promise(() => undefined));

    expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual([
      'Perfil',
      'Ajustes',
      'Cuenta',
    ]);
    expect(signOutButton()).toBeDefined();
  });

  describe('when the account cannot be read', () => {
    it('says that there is no connection, and keeps «Cuenta»', async () => {
      await openSettings(() => Promise.reject(new TypeError('Failed to fetch')));

      await screen.findByText(OFFLINE, { exact: false });
      expect(within(shownAlert()).getByText('Error:')).toBeDefined();
      expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual([
        'Perfil',
        'Ajustes',
        'Cuenta',
      ]);
      expect(signOutButton()).toBeDefined();
    });

    it('says that something failed on our side after an error answer', async () => {
      await openSettings(() => Promise.resolve(Response.json({}, { status: 500 })));

      await screen.findByText(SERVER, { exact: false });
      expect(screen.queryByText('@maria')).toBeNull();
    });

    it('reports an answer outside the contract with its code, and says that it failed', async () => {
      const { reportError } = await openSettings(() =>
        Promise.resolve(Response.json({ alias: 'maria' })),
      );

      await screen.findByText(SERVER, { exact: false });
      expect(reportError).toHaveBeenCalledOnce();
      expect(reportError.mock.calls[0]?.[0]).toMatchObject({ code: CODES.API_CONTRACT_MISMATCH });
    });

    // A success whose body is not JSON, such as the page of a gateway, is a bug too.
    it('reports a success that is not JSON the same way, and says that it failed', async () => {
      const { reportError } = await openSettings(() =>
        Promise.resolve(new Response('<html></html>', { status: 200 })),
      );

      await screen.findByText(SERVER, { exact: false });
      expect(reportError).toHaveBeenCalledOnce();
      expect(reportError.mock.calls[0]?.[0]).toMatchObject({ code: CODES.API_CONTRACT_MISMATCH });
      expect(screen.queryByText('@maria')).toBeNull();
    });
  });

  // G2 § 15, c10, «Alias» (D-ALIASFREQ, D-READMEALIASWEB): «Cambiar el alias» leads to c11, and also
  // in the account of the README, whose change the API refuses when it is saved.
  describe('the alias', () => {
    it('shows it with its «@», and «Cambiar el alias», a link to c11, when it can change', async () => {
      await openSettings();

      await screen.findByRole('heading', { level: 1, name: '@maria' });
      const link = screen.getByRole('link', { name: 'Cambiar el alias' });
      expect(link.getAttribute('href')).toBe('/settings/alias');
      expect(screen.queryByText(/Podrás volver a cambiarlo/)).toBeNull();
    });

    it('says from which day it can change again, with no link, before the 30 days', async () => {
      await openSettings(() =>
        Promise.resolve(
          Response.json({
            ...ACCOUNT,
            aliasChange: { allowed: false, firstAllowedOn: '2027-01-03' },
          }),
        ),
      );

      await screen.findByText('Podrás volver a cambiarlo a partir del 3 de enero de 2027.');
      expect(screen.queryByRole('link', { name: 'Cambiar el alias' })).toBeNull();
    });
  });

  // a1 and a3 of M4 (D-AVATAR).
  describe('the image', () => {
    afterEach(() => {
      clearSavedAvatar();
    });

    it('shows the one that they have, and the way to change it, which says what it changes', async () => {
      await openSettings(() =>
        Promise.resolve(
          Response.json({ ...ACCOUNT, avatar: { kind: 'photo', photo: 'https://p.example/mine' } }),
        ),
      );

      const link = await screen.findByRole('link', { name: 'Cambiar tu imagen' });
      expect(link.textContent).toBe('Cambiar');
      expect(link.getAttribute('href')).toBe('/settings/image');
      expect(document.querySelector('img')?.getAttribute('src')).toBe('https://p.example/mine');
      expect(screen.queryByText(/hemos cambiado tu imagen/)).toBeNull();
    });

    it('says once that it was changed, before the alias', async () => {
      handOverSavedAvatar();
      await openSettings();

      const done = (await screen.findByText('hemos cambiado tu imagen.')).closest(
        '[role="status"]',
      ) as HTMLElement;
      expect(done.textContent).toBe('Hecho: hemos cambiado tu imagen.');
      const title = screen.getByRole('heading', { level: 1, name: '@maria' });
      expect(done.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(peekSavedAvatar()).toBe(false);
    });
  });

  // G2 § 15, c10 and c11: once c11 saved the alias, c10 opens with «Hecho:» and the new alias, which
  // are handed over in memory and never in the address or the history.
  describe('after c11 saved the alias', () => {
    afterEach(() => {
      clearSavedAlias();
    });

    it('says «Hecho: ahora tu alias es …» under the alias, and lets go of it', async () => {
      handOverSavedAlias('marta');
      const { location } = await openSettings(() =>
        Promise.resolve(Response.json({ ...ACCOUNT, alias: 'marta' })),
      );

      const done = (await screen.findByText('ahora tu alias es @marta.')).closest(
        '[role="status"]',
      );
      expect(done?.textContent).toBe('Hecho: ahora tu alias es @marta.');
      expect(screen.getAllByText('@marta')).toHaveLength(2);
      expect(peekSavedAlias()).toBeUndefined();
      expect(location.state).toBeNull();
      expect(location.history).toEqual(['/settings']);
    });
  });

  // c11 opens from Ajustes only when «Cambiar el alias» is followed with a plain click, so that its
  // «Cancelar» and its save go back in the history.
  describe('«Cambiar el alias»', () => {
    afterEach(() => {
      clearChangeAliasOpenedFromSettings();
    });

    it('marks that c11 opens from Ajustes when it is followed', async () => {
      await openSettings();
      const link = await screen.findByRole('link', { name: 'Cambiar el alias' });
      expect(wasChangeAliasOpenedFromSettings()).toBe(false);

      fireEvent.click(link);

      expect(wasChangeAliasOpenedFromSettings()).toBe(true);
    });

    it.each([
      ['a modifier key', { ctrlKey: true }],
      ['another button', { button: 1 }],
    ])('does not mark it with %s, which opens elsewhere', async (_name, init) => {
      await openSettings();
      const link = await screen.findByRole('link', { name: 'Cambiar el alias' });

      fireEvent.click(link, init);

      expect(wasChangeAliasOpenedFromSettings()).toBe(false);
    });
  });

  // G2 § 15, c10: «Borrar la cuenta», a link at the end of the page, after «Cerrar sesión» and its
  // help (D-DELETE). It opens c13, marked in its entry of the history as opened from here, so that
  // «Volver» of c13 and «Cancelar» of c14 return to this entry instead of adding another.
  describe('«Borrar la cuenta»', () => {
    const deleteLink = () => screen.getByRole('link', { name: 'Borrar la cuenta' });

    it('is a link to c13, last in the page, after «Cerrar sesión» and its help', async () => {
      await openSettings();

      await screen.findByRole('heading', { level: 1, name: '@maria' });
      const help = screen.getByText(
        'Solo en este dispositivo: en los demás, la sesión sigue abierta.',
      );
      expect(deleteLink().getAttribute('href')).toBe('/settings/delete-account');
      expect(
        help.compareDocumentPosition(deleteLink()) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect([...document.querySelectorAll('a[href], button')].at(-1)).toBe(deleteLink());
    });

    it('is there while the account has not arrived, as «Cerrar sesión»', async () => {
      await openSettings(() => new Promise(() => undefined));

      expect(deleteLink()).toBeDefined();
    });

    it('opens c13 as a new entry, marked as opened from Ajustes, when it is followed', async () => {
      const { location, fetch } = await openSettings();
      await screen.findByRole('heading', { level: 1, name: '@maria' });

      fireEvent.click(deleteLink());

      expect(location.history).toEqual(['/settings', '/settings/delete-account']);
      expect(openedFromSettings(location.state)).toBe(true);
      expect(fetch).toHaveBeenCalledOnce();
      // The mark of c11 is another one: following this link does not set it.
      expect(wasChangeAliasOpenedFromSettings()).toBe(false);
    });

    it.each([
      ['a modifier key', { ctrlKey: true }],
      ['another button', { button: 1 }],
    ])('leaves %s to the browser, which opens it elsewhere', async (_name, init) => {
      const { location } = await openSettings();
      await screen.findByRole('heading', { level: 1, name: '@maria' });

      fireEvent.click(deleteLink(), init);

      expect(location.history).toEqual(['/settings']);
      expect(openedFromSettings(location.state)).toBe(false);
    });
  });

  describe('without c11', () => {
    it('says nothing of it when c10 opens any other way', async () => {
      await openSettings();

      await screen.findByRole('heading', { level: 1, name: '@maria' });
      expect(screen.queryByText(/ahora tu alias es/)).toBeNull();
    });
  });

  // G2 § 15, c10, «¿Cómo sueles cocinar?» (D-ONBOARDINGAJUSTES): the options of 17a, which save as
  // soon as one is chosen.
  describe('the answer of onboarding', () => {
    const radio = (name: string) => screen.getByRole('radio', { name });
    const GUSTO = 'Cocino por gusto o de vez en cuando';
    const DAILY = 'Cocino a diario o de forma profesional';

    it('shows its question, its help and the two options of 17a, with the saved one chosen', async () => {
      await openSettings();

      await screen.findByRole('heading', { level: 1, name: '@maria' });
      expect(screen.getByRole('radiogroup', { name: '¿Cómo sueles cocinar?' })).toBeDefined();
      expect(screen.getByText('Así ponemos primero lo que más te sirve.')).toBeDefined();
      expect(radio(DAILY).getAttribute('aria-checked')).toBe('true');
      expect(radio(GUSTO).getAttribute('aria-checked')).toBe('false');
      expect(screen.getByText('Recetas para disfrutar sin prisa.')).toBeDefined();
    });

    it('chooses none while the account has no answer', async () => {
      await openSettings(() =>
        Promise.resolve(Response.json({ ...ACCOUNT, onboardingAnswer: null })),
      );

      await screen.findByRole('heading', { level: 1, name: '@maria' });
      expect(radio(GUSTO).getAttribute('aria-checked')).toBe('false');
      expect(radio(DAILY).getAttribute('aria-checked')).toBe('false');
    });

    it('saves the other option at once with PATCH /me, and says «Hecho:»', async () => {
      const patches: unknown[] = [];
      await openSettings(
        api(async (request) => {
          patches.push(await request.clone().json());
          return Response.json({ ...ACCOUNT, onboardingAnswer: 'gusto' });
        }),
      );
      await screen.findByRole('heading', { level: 1, name: '@maria' });

      fireEvent.click(radio(GUSTO));

      await screen.findByText('hemos guardado tu respuesta.');
      expect(patches).toEqual([{ onboardingAnswer: 'gusto' }]);
      expect(radio(GUSTO).getAttribute('aria-checked')).toBe('true');
      const done = screen.getByText('Hecho:').closest('[role="status"]');
      expect(done?.textContent).toBe('Hecho: hemos guardado tu respuesta.');
    });

    it('saves nothing when the option that is chosen is pressed again', async () => {
      const { fetch } = await openSettings();
      await screen.findByRole('heading', { level: 1, name: '@maria' });

      fireEvent.click(radio(DAILY));
      await act(settle);

      expect(fetch).toHaveBeenCalledOnce();
      expect(screen.queryByText('hemos guardado tu respuesta.')).toBeNull();
    });

    it('keeps the options inactive while it saves, and saves once', async () => {
      const { fetch } = await openSettings(api(() => new Promise(() => undefined)));
      await screen.findByRole('heading', { level: 1, name: '@maria' });

      fireEvent.click(radio(GUSTO));
      fireEvent.click(radio(DAILY));
      fireEvent.click(radio(GUSTO));
      await act(settle);

      // The account, and one save.
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(radio(GUSTO).getAttribute('aria-disabled')).toBe('true');
    });

    it('goes back to the saved option and says there is no connection when it cannot save', async () => {
      await openSettings(api(() => Promise.reject(new TypeError('Failed to fetch'))));
      await screen.findByRole('heading', { level: 1, name: '@maria' });

      fireEvent.click(radio(GUSTO));

      await screen.findByText(OFFLINE, { exact: false });
      expect(radio(DAILY).getAttribute('aria-checked')).toBe('true');
      expect(radio(GUSTO).getAttribute('aria-checked')).toBe('false');
      expect(screen.queryByText('hemos guardado tu respuesta.')).toBeNull();
    });

    it('goes back to the saved option, with no answer chosen, when the API fails', async () => {
      await openSettings(
        api(() => Promise.resolve(Response.json({}, { status: 500 })), {
          ...ACCOUNT,
          onboardingAnswer: null,
        }),
      );
      await screen.findByRole('heading', { level: 1, name: '@maria' });

      fireEvent.click(radio(GUSTO));

      await screen.findByText(SERVER, { exact: false });
      expect(radio(GUSTO).getAttribute('aria-checked')).toBe('false');
      expect(radio(DAILY).getAttribute('aria-checked')).toBe('false');
    });

    it('takes «Hecho:» away when the next choice is made, and can save again', async () => {
      const answers = ['gusto', 'diario'];
      await openSettings(
        api(() =>
          Promise.resolve(Response.json({ ...ACCOUNT, onboardingAnswer: answers.shift() })),
        ),
      );
      await screen.findByRole('heading', { level: 1, name: '@maria' });

      fireEvent.click(radio(GUSTO));
      await screen.findByText('hemos guardado tu respuesta.');
      fireEvent.click(radio(DAILY));

      expect(screen.queryByText('hemos guardado tu respuesta.')).toBeNull();
      await screen.findByText('hemos guardado tu respuesta.');
      expect(radio(DAILY).getAttribute('aria-checked')).toBe('true');
    });
  });

  // G2 § 15, c10 and c12 (D-TZ, D-TZPICK): the zone of the account, with its identifier and its
  // name, and the one way to change it, the zone of the device.
  describe('the time zone', () => {
    const useDevice = () => screen.queryByRole('button', { name: /^Usar la de este dispositivo/ });

    it('shows the zone of the account with its identifier and its name, and its help', async () => {
      await openSettings();

      await screen.findByRole('heading', { level: 1, name: '@maria' });
      expect(screen.getByText(/^Europe\/Madrid \(.+\)$/)).toBeDefined();
      expect(
        screen.getByText('Cocotta la usa para saber cuándo empieza y termina tu día.'),
      ).toBeDefined();
    });

    it('offers nothing when the device has the same zone', async () => {
      await openSettings();

      await screen.findByRole('heading', { level: 1, name: '@maria' });
      expect(useDevice()).toBeNull();
    });

    // The engines name some zones in their own way: Asia/Kolkata and Asia/Calcutta are one zone.
    it('offers nothing when the device names the same zone in another way', async () => {
      deviceIs('Asia/Kolkata');
      await openSettings(() =>
        Promise.resolve(Response.json({ ...ACCOUNT, timeZone: 'Asia/Calcutta' })),
      );

      await screen.findByRole('heading', { level: 1, name: '@maria' });
      expect(useDevice()).toBeNull();
    });

    it('offers «Usar la de este dispositivo: …» with the zone of the device when it is another', async () => {
      deviceIs('Atlantic/Canary', 'hora de Europa occidental');
      await openSettings();

      await screen.findByRole('heading', { level: 1, name: '@maria' });
      expect(screen.getByRole('button', { name: /^Usar la de este dispositivo/ }).textContent).toBe(
        'Usar la de este dispositivo: Atlantic/Canary (hora de Europa occidental)',
      );
    });

    it('sends the zone of the device with PATCH /me, and shows the change that waits for its day', async () => {
      deviceIs('Atlantic/Canary', 'hora de Europa occidental');
      const patches: unknown[] = [];
      await openSettings(
        api(async (request) => {
          patches.push(await request.clone().json());
          return Response.json({
            ...ACCOUNT,
            pendingTimeZone: { timeZone: 'Atlantic/Canary', startsOn: '2026-12-08' },
          });
        }),
      );
      await screen.findByRole('heading', { level: 1, name: '@maria' });

      fireEvent.click(screen.getByRole('button', { name: /^Usar la de este dispositivo/ }));

      await screen.findByText(/^a partir del 8 de diciembre de 2026/);
      expect(patches).toEqual([{ timeZone: 'Atlantic/Canary' }]);
      expect(
        screen.getByText(/^a partir del 8 de diciembre de 2026/).closest('[role="status"]')
          ?.textContent,
      ).toContain(
        'Info: a partir del 8 de diciembre de 2026, tu zona horaria será Atlantic/Canary (',
      );
      // The account keeps its zone until then, and there is nothing left to offer.
      expect(screen.getByText(/^Europe\/Madrid \(.+\)$/)).toBeDefined();
      expect(useDevice()).toBeNull();
    });

    // Two saves at once, each with its own PATCH /me: the zone that answers last brings the account
    // as it was when it left, and must not take back the answer that was saved meanwhile.
    it('keeps the answer saved meanwhile when the zone answers later', async () => {
      deviceIs('Atlantic/Canary', 'hora de Europa occidental');
      let answerZone: () => void = () => undefined;
      await openSettings(
        api(async (request) => {
          const body = (await request.clone().json()) as { timeZone?: string };
          if (body.timeZone === undefined) {
            return Response.json({ ...ACCOUNT, onboardingAnswer: 'gusto' });
          }
          return new Promise<Response>((resolve) => {
            answerZone = () => {
              resolve(
                Response.json({
                  ...ACCOUNT,
                  pendingTimeZone: { timeZone: 'Atlantic/Canary', startsOn: '2026-12-08' },
                }),
              );
            };
          });
        }),
      );
      await screen.findByRole('heading', { level: 1, name: '@maria' });

      fireEvent.click(screen.getByRole('button', { name: /^Usar la de este dispositivo/ }));
      const gusto = () =>
        screen.getByRole('radio', { name: 'Cocino por gusto o de vez en cuando' });
      fireEvent.click(gusto());
      await screen.findByText('hemos guardado tu respuesta.');
      act(() => {
        answerZone();
      });

      await screen.findByText(/^a partir del 8 de diciembre de 2026/);
      expect(gusto().getAttribute('aria-checked')).toBe('true');
    });

    // The button goes once the zone is sent, and the focus that it had must not fall to the page.
    it('gives the focus to the zone when its button goes with the focus on it', async () => {
      deviceIs('Atlantic/Canary', 'hora de Europa occidental');
      await openSettings(
        api(() =>
          Promise.resolve(
            Response.json({
              ...ACCOUNT,
              pendingTimeZone: { timeZone: 'Atlantic/Canary', startsOn: '2026-12-08' },
            }),
          ),
        ),
      );
      await screen.findByRole('heading', { level: 1, name: '@maria' });
      const button = screen.getByRole('button', { name: /^Usar la de este dispositivo/ });
      button.focus();

      fireEvent.click(button);

      await screen.findByText(/^a partir del 8 de diciembre de 2026/);
      await waitFor(() => {
        expect(document.activeElement).toBe(screen.getByText(/^Europe\/Madrid \(.+\)$/));
      });
    });

    // A zone that `Intl` does not know is compared as it was written.
    it('compares a zone that Intl does not know as it is written', async () => {
      deviceIs('Mars/Olympus');
      await openSettings(() =>
        Promise.resolve(Response.json({ ...ACCOUNT, timeZone: 'Mars/Olympus' })),
      );

      await screen.findByRole('heading', { level: 1, name: '@maria' });
      expect(useDevice()).toBeNull();
    });

    it('offers the zone of the device when it is one that Intl does not know and another is in force', async () => {
      deviceIs('Mars/Olympus');
      await openSettings();

      await screen.findByRole('heading', { level: 1, name: '@maria' });
      expect(useDevice()).not.toBeNull();
    });

    it('shows the change that already waits, and offers nothing when it is the zone of the device', async () => {
      deviceIs('Atlantic/Canary', 'hora de Europa occidental');
      await openSettings(() =>
        Promise.resolve(
          Response.json({
            ...ACCOUNT,
            pendingTimeZone: { timeZone: 'Atlantic/Canary', startsOn: '2026-12-08' },
          }),
        ),
      );

      await screen.findByText(/^a partir del 8 de diciembre de 2026/);
      expect(useDevice()).toBeNull();
    });

    it('offers the zone of the device again when the change that waits is for another one', async () => {
      deviceIs('Europe/Madrid');
      await openSettings(() =>
        Promise.resolve(
          Response.json({
            ...ACCOUNT,
            pendingTimeZone: { timeZone: 'Atlantic/Canary', startsOn: '2026-12-08' },
          }),
        ),
      );

      await screen.findByText(/^a partir del 8 de diciembre de 2026/);
      expect(useDevice()).not.toBeNull();
    });

    it('keeps the button, inactive, while it saves, and sends once', async () => {
      deviceIs('Atlantic/Canary');
      const { fetch } = await openSettings(api(() => new Promise(() => undefined)));
      await screen.findByRole('heading', { level: 1, name: '@maria' });

      fireEvent.click(screen.getByRole('button', { name: /^Usar la de este dispositivo/ }));
      fireEvent.click(screen.getByRole('button', { name: /^Usar la de este dispositivo/ }));
      await act(settle);

      // The account, and one send.
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(
        screen
          .getByRole('button', { name: /^Usar la de este dispositivo/ })
          .getAttribute('aria-disabled'),
      ).toBe('true');
    });

    it('says there is no connection, and keeps the button, when it cannot save', async () => {
      deviceIs('Atlantic/Canary');
      await openSettings(api(() => Promise.reject(new TypeError('Failed to fetch'))));
      await screen.findByRole('heading', { level: 1, name: '@maria' });

      fireEvent.click(screen.getByRole('button', { name: /^Usar la de este dispositivo/ }));

      await screen.findByText(OFFLINE, { exact: false });
      expect(useDevice()).not.toBeNull();
      expect(screen.queryByText(/^a partir del/)).toBeNull();
    });

    it('says that something failed on our side when the API refuses it', async () => {
      deviceIs('Atlantic/Canary');
      await openSettings(api(() => Promise.resolve(Response.json({}, { status: 400 }))));
      await screen.findByRole('heading', { level: 1, name: '@maria' });

      fireEvent.click(screen.getByRole('button', { name: /^Usar la de este dispositivo/ }));

      await screen.findByText(SERVER, { exact: false });
      expect(useDevice()).not.toBeNull();
    });

    it('reports an answer outside the contract with its code', async () => {
      deviceIs('Atlantic/Canary');
      const { reportError } = await openSettings(
        api(() => Promise.resolve(Response.json({ alias: 'maria' }))),
      );
      await screen.findByRole('heading', { level: 1, name: '@maria' });

      fireEvent.click(screen.getByRole('button', { name: /^Usar la de este dispositivo/ }));

      await screen.findByText(SERVER, { exact: false });
      expect(reportError.mock.calls[0]?.[0]).toMatchObject({ code: CODES.API_CONTRACT_MISMATCH });
    });
  });

  // G2 § 15, c10, «Accesibilidad» (D-ACCSYNC): its help, and the button that opens the one sheet of
  // § 14, which the header owns.
  describe('accessibility', () => {
    it('shows its help and opens the sheet of the page, telling it which button asked', async () => {
      const { opened } = await openSettings();
      await screen.findByRole('heading', { level: 1, name: '@maria' });
      expect(
        screen.getByText(
          'Tamaño del texto, contraste, movimiento y tema. Se guardan en tu cuenta y te siguen a cada dispositivo en el que inicies sesión.',
        ),
      ).toBeDefined();

      const button = screen.getByRole('button', { name: 'Abrir los ajustes de accesibilidad' });
      fireEvent.click(button);

      expect(opened).toHaveBeenCalledExactlyOnceWith(button);
    });
  });
});
