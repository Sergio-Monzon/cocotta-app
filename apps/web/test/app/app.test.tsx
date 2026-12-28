import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  FROM_CARD_STATE,
  FROM_COOKBOOK_STATE,
  FROM_RECIPE_STATE,
  FROM_SEARCH_STATE,
} from '../../src/features/recipes/recipe-routes';
import { App } from '../../src/app/app';
import styles from '../../src/app/app.module.css';
import homeStyles from '../../src/features/recipes/home-view.module.css';
import { createApiClient } from '../../src/shared/api/client';
import { CodedError } from '../../src/shared/errors/coded-error';
import { CODES } from '../../src/shared/errors/codes';
import type { ReportHandledError } from '../../src/shared/observability/report-errors';
import { createSession, type SessionIdentity } from '../../src/shared/session/session';
import { keepSignedInMark } from '../../src/shared/session/signed-in-mark';
import type { AccessibilityChoices } from '../../src/shared/preferences/accessibility-preferences';
import {
  deferred,
  FAKE_UID,
  fakeIdentity,
  fakeUser,
  settle,
} from '../shared/session/fake-identity';
import { clearPageStyles, stylePage } from '../shared/ui/page-styles';

/**
 * The rules of a module of `src`, without their comments, whose token names, such as
 * `space.gutter`, would read as classes to `stylePage`.
 */
const cssOf = (file: string) =>
  readFileSync(join(import.meta.dirname, '../../src', file), 'utf8').replaceAll(
    /\/\*[\s\S]*?\*\//g,
    '',
  );

/** Opens the app at `path` once its SDK has said that no one is signed in. */
async function renderSignedOutAt(path: string) {
  const identity = fakeIdentity();
  renderAt(
    path,
    createSession(() => Promise.resolve(identity.auth)),
  );
  await act(settle);
  act(() => {
    identity.emit(null);
  });
}

/** Opens the app at `path` once the SDK has said who is signed in. */
async function renderSignedInAt(path: string, emailVerified: boolean) {
  const identity = fakeIdentity();
  renderAt(
    path,
    createSession(() => Promise.resolve(identity.auth)),
  );
  await act(settle);
  act(() => {
    identity.emit(fakeUser({ emailVerified }));
  });
  return identity;
}

/**
 * The text of the alert, once the failure is on screen. The live region is on the page from the
 * start, empty, so the test waits for the failure's text, not for the region (G2 § 0.5).
 */
async function failureShown(): Promise<string | null> {
  await screen.findByText(/no hemos podido cargar las recetas/);
  return screen.getByRole('alert').textContent;
}

/** A session whose SDK never arrives, so the page never knows it. */
function unknownSession() {
  return createSession(() => new Promise<SessionIdentity>(() => undefined));
}

/**
 * Opens the app at `path` of jsdom's address, with an API that answers as `answer` says, and by
 * default never answers. The client of the page reads `fetch` when it is made, so the API is set
 * before.
 */
function renderAt(
  path: string,
  session = unknownSession(),
  answer: (request: Request) => Promise<Response> = () => new Promise(() => undefined),
) {
  window.history.replaceState(null, '', path);
  vi.stubGlobal('fetch', vi.fn(answer));
  render(<App apiClient={createApiClient('http://api.test', session)} session={session} />);
}

/** «Cocotta» at the top left of every screen, the way home (D-HEADERLINK). */
function homeLink() {
  return within(screen.getByRole('banner')).getByRole('link', { name: 'Cocotta' });
}

describe('App', () => {
  beforeEach(() => {
    // What `public/theme.js` offers before the app starts, in its simplest form.
    window.cocottaAccessibility = {
      read: () => ({ theme: 'system', contrast: 'system', motion: 'system', textScale: 1 }),
      save: (choices) => choices,
      subscribe: () => () => undefined,
      pendingAccount: () => null,
      markPending: () => undefined,
      clearPending: () => undefined,
    };
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete window.cocottaAccessibility;
    window.history.replaceState(null, '', '/');
  });

  // D-ACCENTRY and G2 § 15, c16: «Cocotta» at the top left, and at the top right the place of the
  // session and then the button that opens the accessibility settings, in the header of the page.
  it('puts the place of the session and then «Accesibilidad» at the top right, after «Cocotta»', () => {
    renderAt('/');

    const home = homeLink();
    const button = screen.getByRole('button', { name: 'Accesibilidad' });
    const actions = home.nextElementSibling;
    expect(home.parentElement?.className).toBe(styles.header);
    expect(home.previousElementSibling).toBeNull();
    expect(actions?.className).toBe(styles.actions);
    expect(actions?.nextElementSibling).toBeNull();
    expect(button.parentElement).toBe(actions);
    expect(actions?.firstElementChild?.nextElementSibling).toBe(button);
  });

  // ADR-0011: the page does not wait for the SDK. Until it knows the session, the header keeps the
  // place of «Iniciar sesión» or «Perfil» empty, and afterwards fills it.
  describe('in the header, with the session', () => {
    it('keeps the place of the session empty while the page does not know it', () => {
      keepSignedInMark(true);
      renderAt('/');

      const actions = homeLink().nextElementSibling;
      expect(actions?.firstElementChild?.childElementCount).toBe(0);
      expect(within(screen.getByRole('banner')).getAllByRole('link')).toEqual([homeLink()]);
    });

    it('offers «Iniciar sesión» once the page knows that no one is signed in', async () => {
      const identity = fakeIdentity();
      renderAt(
        '/',
        createSession(() => Promise.resolve(identity.auth)),
      );
      await act(settle);

      act(() => {
        identity.emit(null);
      });

      const signIn = within(screen.getByRole('banner')).getByRole('link', {
        name: 'Iniciar sesión',
      });
      expect(signIn.getAttribute('href')).toBe('/sign-in');
    });
  });

  // D-HEADERLINK: «Cocotta» in the header is a link to the home page and no longer a title. Each
  // screen has one `h1`, its own, and the home page's is «Cocotta».
  describe('at the home page', () => {
    it('has one title, «Cocotta», in its main content', () => {
      renderAt('/');

      const titles = screen.getAllByRole('heading', { level: 1 });
      expect(titles.map((title) => title.textContent)).toEqual(['Cocotta']);
      expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 })).toBe(titles[0]);
    });

    it('links «Cocotta» in the header to the home page, without making it a title', () => {
      renderAt('/');

      expect(homeLink().getAttribute('href')).toBe('/');
      expect(within(screen.getByRole('banner')).queryByRole('heading')).toBeNull();
    });

    // A screen reader finds the header and the main content as two landmarks, side by side.
    it('keeps the header out of the main content', () => {
      renderAt('/');

      expect(screen.getByRole('main').contains(screen.getByRole('banner'))).toBe(false);
    });

    // As the browser does with a link to the page that is open: it neither loads the page again nor
    // adds the same page to the history, so «Atrás» never stays on it.
    it('stays when «Cocotta» is pressed, with no new load and no new entry in the history', () => {
      renderAt('/');
      const entries = window.history.length;

      const loads = fireEvent.click(homeLink());

      expect(loads).toBe(false);
      expect(window.location.pathname).toBe('/');
      expect(window.history.length).toBe(entries);
    });

    it('leaves the focus where it is on the first load', () => {
      renderAt('/');

      expect(document.activeElement).toBe(document.body);
    });
  });

  // ADR-0012: there is no text and no sheet of G2 for a page that does not exist, so an address that
  // the app does not know takes the person home, in place of that address.
  describe('at an address that it does not know', () => {
    it('shows the home page, in place of that address in the history', () => {
      window.history.replaceState(null, '', '/');
      const entries = window.history.length;

      renderAt('/no/such/page');

      expect(window.location.pathname).toBe('/');
      expect(window.history.length).toBe(entries);
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Cocotta');
    });

    it('leaves the focus where it is, because that is still the first load', () => {
      renderAt('/no/such/page');

      expect(document.activeElement).toBe(document.body);
    });
  });

  // G2 § 15, c1, at its address of ADR-0012 (D-ROUTES), loaded apart from the entry JavaScript.
  describe('at the sign-in screen', () => {
    beforeEach(() => {
      vi.stubGlobal('scrollTo', vi.fn());
    });

    it('shows c1 once the page knows that no one is signed in', async () => {
      await renderSignedOutAt('/sign-in');

      const title = await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });
      expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 })).toBe(title);
      expect(window.location.pathname).toBe('/sign-in');
    });

    // The SDK has not answered yet: the person may be signed in, so c1 must not flash.
    it('shows nothing of c1 while the page does not know the session', async () => {
      renderAt('/sign-in');
      await act(settle);

      expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
      expect(screen.queryByRole('textbox')).toBeNull();
      expect(window.location.pathname).toBe('/sign-in');
    });

    it('opens from «Iniciar sesión» in the header, with the focus on its title', async () => {
      await renderSignedOutAt('/');

      fireEvent.click(
        within(screen.getByRole('banner')).getByRole('link', { name: 'Iniciar sesión' }),
      );

      const title = await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });
      expect(window.location.pathname).toBe('/sign-in');
      expect(document.activeElement).toBe(title);
    });
  });

  // G2 § 15, c8, at its address of ADR-0012 (D-ROUTES), loaded apart: for whoever has no session,
  // as c1, from which it opens (G2 § 15, «El recorrido»).
  describe('at the screen to reset the password', () => {
    beforeEach(() => {
      vi.stubGlobal('scrollTo', vi.fn());
    });

    it('shows c8 once the page knows that no one is signed in, named in the tab', async () => {
      await renderSignedOutAt('/reset-password');

      const title = await screen.findByRole('heading', {
        level: 1,
        name: 'Restablecer la contraseña',
      });
      expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 })).toBe(title);
      expect(window.location.pathname).toBe('/reset-password');
      expect(document.title).toBe('Restablecer la contraseña · Cocotta');
    });

    it('shows nothing of c8 while the page does not know the session', async () => {
      renderAt('/reset-password');
      await act(settle);

      expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
      expect(window.location.pathname).toBe('/reset-password');
    });

    it('sends whoever arrives signed in home, as c1 does', async () => {
      await renderSignedInAt('/reset-password', true);

      await screen.findByRole('heading', { level: 1, name: 'Cocotta' });
      expect(window.location.pathname).toBe('/');
    });

    it('opens from «¿Olvidaste tu contraseña?» on c1, with the focus on its title', async () => {
      await renderSignedOutAt('/sign-in');
      await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });

      fireEvent.click(screen.getByRole('link', { name: '¿Olvidaste tu contraseña?' }));

      const title = await screen.findByRole('heading', {
        level: 1,
        name: 'Restablecer la contraseña',
      });
      expect(window.location.pathname).toBe('/reset-password');
      expect(document.activeElement).toBe(title);
    });

    // WCAG 3.3.7: what was written on c1 is not asked for again, and never travels in the address.
    it('starts with the email written on c1, which the address and the history do not keep', async () => {
      await renderSignedOutAt('/sign-in');
      await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });
      fireEvent.change(screen.getByRole('textbox', { name: 'Correo electrónico' }), {
        target: { value: 'demo@example.com' },
      });

      fireEvent.click(screen.getByRole('link', { name: '¿Olvidaste tu contraseña?' }));

      await screen.findByRole('heading', { level: 1, name: 'Restablecer la contraseña' });
      expect(screen.getByRole('textbox', { name: 'Correo electrónico' })).toHaveProperty(
        'value',
        'demo@example.com',
      );
      expect(`${window.location.pathname}${window.location.search}`).toBe('/reset-password');
      expect(window.history.state).toBeNull();
    });

    it('goes back to c1 with «Volver a iniciar sesión»', async () => {
      await renderSignedOutAt('/reset-password');
      await screen.findByRole('heading', { level: 1, name: 'Restablecer la contraseña' });

      fireEvent.click(screen.getByRole('link', { name: 'Volver a iniciar sesión' }));

      await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });
      expect(window.location.pathname).toBe('/sign-in');
    });
  });

  // G2 § 15, c4, at `/sign-up` (D-SIGNUPROUTE), loaded apart and for whoever has no session, as c1,
  // from which it opens (G2 § 15, «El recorrido de M2»). The gate keeps it while the sign-up calls
  // the API with a session whose address is not verified yet (T11.3).
  describe('at the sign-up screen', () => {
    beforeEach(() => {
      vi.stubGlobal('scrollTo', vi.fn());
    });

    it('shows c4 once the page knows that no one is signed in, named in the tab', async () => {
      await renderSignedOutAt('/sign-up');

      const title = await screen.findByRole('heading', { level: 1, name: 'Crea tu cuenta' });
      expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 })).toBe(title);
      expect(window.location.pathname).toBe('/sign-up');
      expect(document.title).toBe('Crea tu cuenta · Cocotta');
    });

    // The SDK has not answered yet: the person may be signed in, so c4 must not flash.
    it('shows nothing of c4 while the page does not know the session', async () => {
      renderAt('/sign-up');
      await act(settle);

      expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
      expect(screen.queryByRole('textbox')).toBeNull();
      expect(window.location.pathname).toBe('/sign-up');
    });

    it('opens from «¿Tienes una invitación? Crea tu cuenta» on c1, with the focus on its title', async () => {
      await renderSignedOutAt('/sign-in');
      await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });

      fireEvent.click(screen.getByRole('link', { name: '¿Tienes una invitación? Crea tu cuenta' }));

      const title = await screen.findByRole('heading', { level: 1, name: 'Crea tu cuenta' });
      expect(window.location.pathname).toBe('/sign-up');
      expect(document.activeElement).toBe(title);
    });

    it('sends whoever arrives signed in home, as c1 does', async () => {
      await renderSignedInAt('/sign-up', true);

      await screen.findByRole('heading', { level: 1, name: 'Cocotta' });
      expect(window.location.pathname).toBe('/');
    });

    // G2 § 15, «El recorrido»: c4 → the API creates the account → the web signs in and asks for the
    // first email → c7. The session it opens is unverified, and c4 holds its route until it is done.
    it('creates the account with the API client of the page, and then opens c7', async () => {
      window.history.replaceState(null, '', '/sign-up');
      const fetch = vi.fn((request: Request) =>
        Promise.resolve(
          request.method === 'POST' && new URL(request.url).pathname === '/accounts'
            ? Response.json({ alias: 'nueva_cocinera', timeZone: 'Europe/Madrid' }, { status: 201 })
            : Response.json({ status: 'ok' }),
        ),
      );
      vi.stubGlobal('fetch', fetch);
      const identity = fakeIdentity();
      identity.auth.signIn.mockImplementation(() =>
        Promise.resolve(fakeUser({ emailVerified: false })),
      );
      const session = createSession(() => Promise.resolve(identity.auth));
      render(<App apiClient={createApiClient('http://api.test', session)} session={session} />);
      await act(settle);
      act(() => {
        identity.emit(null);
      });
      await screen.findByRole('heading', { level: 1, name: 'Crea tu cuenta' });

      fireEvent.change(screen.getByRole('textbox', { name: 'Código de invitación' }), {
        target: { value: '0123-4567-89AB-CDEF-GHJK-MNPQ' },
      });
      fireEvent.change(screen.getByRole('textbox', { name: 'Correo electrónico' }), {
        target: { value: 'nueva@example.com' },
      });
      fireEvent.change(screen.getByLabelText('Contraseña', { selector: 'input' }), {
        target: { value: 'tomate azul lunes cuchara' },
      });
      fireEvent.change(screen.getByRole('textbox', { name: 'Alias' }), {
        target: { value: 'nueva_cocinera' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Crear la cuenta' }));

      await screen.findByRole('heading', { level: 1, name: 'Revisa tu correo' });
      expect(window.location.pathname).toBe('/verify-email');
      expect(identity.auth.signIn).toHaveBeenCalledExactlyOnceWith(
        'nueva@example.com',
        'tomate azul lunes cuchara',
      );
      expect(identity.auth.sendEmailVerification).toHaveBeenCalledOnce();
    });

    // G2 § 15, c4: «¿Ya tienes cuenta? Inicia sesión» goes back to c1.
    it('goes back to c1 with «¿Ya tienes cuenta? Inicia sesión»', async () => {
      await renderSignedOutAt('/sign-up');
      await screen.findByRole('heading', { level: 1, name: 'Crea tu cuenta' });

      fireEvent.click(screen.getByRole('link', { name: '¿Ya tienes cuenta? Inicia sesión' }));

      await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });
      expect(window.location.pathname).toBe('/sign-in');
    });
  });

  // G2 § 15, c9, at `/auth/action` (D-ROUTES), where the link of each email of Identity Platform
  // leads (ADR-0011): reachable with a session or without one, verified or not, and loaded apart.
  // Its one-time code never stays in the address or in the history.
  describe('at the page of the link of an email', () => {
    const CODE = 'oob-code-sentinel-5a4b3c';
    // A mode that Cocotta does not use, which shows the error state whatever T10.9 adds.
    const LINK = `/auth/action?mode=recoverEmail&oobCode=${CODE}&continueUrl=https%3A%2F%2Fevil.example%2F`;

    beforeEach(() => {
      vi.stubGlobal('scrollTo', vi.fn());
    });

    it('drops the code from the address, in place of the entry of the link in the history', async () => {
      const entries = window.history.length + 1;
      await renderSignedOutAt(LINK);

      await screen.findByRole('heading', { level: 1, name: 'El enlace del correo' });
      expect(`${window.location.pathname}${window.location.search}`).toBe('/auth/action');
      expect(window.location.href).not.toContain(CODE);
      expect(window.history.length).toBeLessThanOrEqual(entries);
    });

    it('shows the error state of a link that it cannot use, with its title in focus and in the tab', async () => {
      await renderSignedOutAt(LINK);

      const title = await screen.findByRole('heading', { level: 1, name: 'El enlace del correo' });
      expect(document.activeElement).toBe(title);
      expect(document.title).toBe('El enlace del correo · Cocotta');
      await screen.findByText('este enlace ya no sirve', { exact: false });
      expect(screen.getByRole('link', { name: 'Pedir otro enlace' }).getAttribute('href')).toBe(
        '/reset-password',
      );
    });

    // G2 § 15, «El recorrido»: c8 → the email of Identity Platform → c9 → c1.
    it('resets the password from a link, with its code out of the address, and leads to c1', async () => {
      const identity = fakeIdentity();
      renderAt(
        `/auth/action?mode=resetPassword&oobCode=${CODE}&continueUrl=https%3A%2F%2Fevil.example%2F`,
        createSession(() => Promise.resolve(identity.auth)),
      );
      await act(settle);
      act(() => {
        identity.emit(null);
      });

      await screen.findByRole('heading', { level: 1, name: 'Elige una contraseña nueva' });
      expect(`${window.location.pathname}${window.location.search}`).toBe('/auth/action');
      expect(identity.auth.checkPasswordResetCode).toHaveBeenCalledExactlyOnceWith(CODE);
      fireEvent.change(screen.getByLabelText('Contraseña nueva', { selector: 'input' }), {
        target: { value: 'tomate azul lunes cuchara' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Guardar la contraseña' }));
      await screen.findByText('ya tienes una contraseña nueva', { exact: false });
      fireEvent.click(
        within(screen.getByRole('main')).getByRole('link', { name: 'Iniciar sesión' }),
      );

      await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });
      expect(identity.auth.confirmPasswordReset).toHaveBeenCalledExactlyOnceWith(
        CODE,
        'tomate azul lunes cuchara',
      );
      expect(window.location.pathname).toBe('/sign-in');
    });

    it('shows c9 while the page does not know the session', async () => {
      renderAt(LINK);

      await screen.findByRole('heading', { level: 1, name: 'El enlace del correo' });
      expect(window.location.pathname).toBe('/auth/action');
    });

    // D-PASSWORD sends an unverified account to c7 from anywhere else (ADR-0012).
    it('shows c9 to an account whose email is not verified, and never sends it to c7', async () => {
      await renderSignedInAt(LINK, false);

      await screen.findByRole('heading', { level: 1, name: 'El enlace del correo' });
      expect(window.location.pathname).toBe('/auth/action');
      expect(screen.queryByRole('heading', { level: 1, name: 'Revisa tu correo' })).toBeNull();
    });

    it('shows c9 to an account whose email is verified, too', async () => {
      await renderSignedInAt(LINK, true);

      await screen.findByRole('heading', { level: 1, name: 'El enlace del correo' });
      expect(window.location.pathname).toBe('/auth/action');
    });

    // G2 § 15, «El recorrido»: the link of the verification email opens c9, which says «Hecho: tu
    // correo está verificado.», and «Continuar» leads on. The exception of both gates, walked with
    // the session of the account that the link verifies (ADR-0012).
    describe('to verify the email', () => {
      const VERIFY_LINK = `/auth/action?mode=verifyEmail&oobCode=${CODE}&continueUrl=https%3A%2F%2Fevil.example%2F`;
      /** Part of «Hecho: tu correo está verificado.», whose prefix `Status` writes apart. */
      const VERIFIED = 'tu correo está verificado';

      /**
       * c9 at the link, once the SDK says who is signed in, whom reading again finds verified, with
       * an API whose `GET /me` gives `onboardingAnswer`, and whose other answers never come.
       */
      async function openSignedIn(onboardingAnswer: 'gusto' | null = 'gusto') {
        const identity = fakeIdentity();
        const session = createSession(() => Promise.resolve(identity.auth));
        renderAt(VERIFY_LINK, session, (request) =>
          new URL(request.url).pathname === '/me'
            ? Promise.resolve(
                Response.json({
                  alias: 'nueva',
                  emailVerified: true,
                  timeZone: 'Europe/Madrid',
                  pendingTimeZone: null,
                  onboardingAnswer,
                  aliasChange: { allowed: false, firstAllowedOn: '2027-01-03' },
                  accessibility: null,
                  avatar: { kind: 'initial' },
                }),
              )
            : new Promise(() => undefined),
        );
        await act(settle);
        const person = fakeUser({ emailVerified: false });
        identity.auth.refreshUser.mockImplementation(() => {
          person.emailVerified = true;
          return Promise.resolve(person);
        });
        act(() => {
          identity.emit(person);
        });
        return { identity, session, person };
      }

      it('applies the code, with the code out of the address and `continueUrl` never followed', async () => {
        const entries = window.history.length + 1;
        const { identity } = await openSignedIn();

        await screen.findByText(VERIFIED, { exact: false });
        expect(`${window.location.pathname}${window.location.search}`).toBe('/auth/action');
        expect(window.location.href).not.toContain(CODE);
        expect(window.location.origin).toBe('http://localhost:3000');
        expect(window.history.length).toBeLessThanOrEqual(entries);
        expect(identity.auth.applyVerificationCode).toHaveBeenCalledExactlyOnceWith(CODE);
        expect(document.title).toBe('Verificar el correo · Cocotta');
      });

      it('keeps an account whose email was not verified on c9 while it turns verified, and then leads home', async () => {
        const { identity, session } = await openSignedIn();

        await screen.findByText(VERIFIED, { exact: false });
        expect(identity.auth.refreshUser).toHaveBeenCalledOnce();
        expect(session.state()).toEqual({
          status: 'signed-in',
          emailVerified: true,
          expired: false,
        });
        expect(window.location.pathname).toBe('/auth/action');
        expect(screen.queryByRole('heading', { level: 1, name: 'Revisa tu correo' })).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

        await screen.findByRole('heading', { level: 1, name: 'Cocotta' });
        expect(window.location.pathname).toBe('/');
      });

      // G2 § 15, «El recorrido», and D-ONBOARDING: 17a while the question has no answer.
      it('leads to 17a with «Continuar» when the question of onboarding has no answer', async () => {
        await openSignedIn(null);
        await screen.findByText(VERIFIED, { exact: false });

        fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

        await screen.findByRole('heading', { level: 1, name: '¿Cómo sueles cocinar?' });
        expect(window.location.pathname).toBe('/onboarding');
      });

      // c15 never covers c9: the link works with Identity Platform alone.
      it('verifies the email under a session that the API refused, without c15', async () => {
        const { session, person } = await openSignedIn();
        act(() => {
          session.expire(person);
        });

        await screen.findByText(VERIFIED, { exact: false });
        expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Verificar el correo');
        expect(
          screen.queryByRole('heading', { level: 1, name: 'Tu sesión ha caducado' }),
        ).toBeNull();
      });

      it('verifies the email with no one signed in, and leads to c1 with «Continuar»', async () => {
        await renderSignedOutAt(VERIFY_LINK);

        fireEvent.click(await screen.findByRole('button', { name: 'Continuar' }));

        await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });
        expect(window.location.pathname).toBe('/sign-in');
      });

      // `cuenta.enlace.otro` leads to c7, which needs a session: without one, c1, with the way back.
      it('leads from the error state of a used link to c7, through c1 without a session', async () => {
        const identity = fakeIdentity();
        identity.auth.applyVerificationCode.mockRejectedValueOnce(
          new CodedError(CODES.IDENTITY_ACTION_CODE_REJECTED),
        );
        renderAt(
          VERIFY_LINK,
          createSession(() => Promise.resolve(identity.auth)),
        );
        await act(settle);
        act(() => {
          identity.emit(null);
        });

        await screen.findByText('este enlace ya no sirve', { exact: false });
        fireEvent.click(screen.getByRole('link', { name: 'Pedir otro enlace' }));

        await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });
        expect(`${window.location.pathname}${window.location.search}`).toBe(
          `/sign-in?${new URLSearchParams({ next: '/verify-email' }).toString()}`,
        );
      });
    });
  });

  // G2 § 15, c7, at its address of ADR-0012 (D-ROUTES): the only screen of an account whose email
  // is not verified (D-PASSWORD), loaded apart, with «Cerrar sesión» as its other way out.
  describe('at the screen that asks to verify the email', () => {
    beforeEach(() => {
      vi.stubGlobal('scrollTo', vi.fn());
    });

    it('shows c7 to an account without its email verified, named in the tab', async () => {
      await renderSignedInAt('/verify-email', false);

      const title = await screen.findByRole('heading', { level: 1, name: 'Revisa tu correo' });
      expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 })).toBe(title);
      expect(window.location.pathname).toBe('/verify-email');
      expect(document.title).toBe('Revisa tu correo · Cocotta');
    });

    // D-AUTHEXTRA: c1 says that the person signed out on this device, and the address says nothing.
    // G2 § 15, c11: «Cambiar el alias» of c10 opens it, loaded apart, with the focus on its title and
    // no «Volver» in the header: its way back is «Cancelar», which goes to c10.
    it('opens c11 from «Cambiar el alias», with the focus on its title and no «Volver»', async () => {
      const identity = fakeIdentity();
      const session = createSession(() => Promise.resolve(identity.auth));
      renderAt('/settings', session, () =>
        Promise.resolve(
          Response.json({
            alias: 'maria',
            emailVerified: true,
            timeZone: 'Europe/Madrid',
            pendingTimeZone: null,
            onboardingAnswer: 'gusto',
            aliasChange: { allowed: true, firstAllowedOn: '2026-12-01' },
            accessibility: null,
            avatar: { kind: 'initial' },
          }),
        ),
      );
      await act(settle);
      act(() => {
        identity.emit(fakeUser());
      });
      fireEvent.click(await screen.findByRole('link', { name: 'Cambiar el alias' }));

      const title = await screen.findByRole('heading', { level: 1, name: 'Cambiar el alias' });
      expect(window.location.pathname).toBe('/settings/alias');
      expect(document.activeElement).toBe(title);
      expect(document.title).toBe('Cambiar el alias · Cocotta');
      expect(within(screen.getByRole('banner')).queryByRole('link', { name: 'Volver' })).toBeNull();

      fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));

      await screen.findByRole('heading', { level: 1, name: /^(Perfil|@maria)$/ });
      expect(window.location.pathname).toBe('/settings');
    });

    // a1 to a3 of M4: «Volver» in the header, and never a link that leaves «Perfil» twice.
    it('opens «Tu imagen» from «Perfil», and goes back with «Volver»', async () => {
      const identity = fakeIdentity();
      renderAt(
        '/settings',
        createSession(() => Promise.resolve(identity.auth)),
        () =>
          Promise.resolve(
            Response.json({
              alias: 'maria',
              emailVerified: true,
              timeZone: 'Europe/Madrid',
              pendingTimeZone: null,
              onboardingAnswer: 'gusto',
              aliasChange: { allowed: true, firstAllowedOn: '2026-12-01' },
              accessibility: null,
              avatar: { kind: 'initial' },
            }),
          ),
      );
      await act(settle);
      act(() => {
        identity.emit(fakeUser());
      });
      fireEvent.click(await screen.findByRole('link', { name: 'Cambiar tu imagen' }));

      const title = await screen.findByRole('heading', { level: 1, name: 'Tu imagen' });
      expect(window.location.pathname).toBe('/settings/image');
      expect(document.activeElement).toBe(title);
      expect(document.title).toBe('Tu imagen · Cocotta');

      fireEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Volver' }));

      await screen.findByRole('heading', { level: 1, name: /^(Perfil|@maria)$/ });
      expect(window.location.pathname).toBe('/settings');
    });

    it('sends whoever is signed out from «Tu imagen» to c1, with no «Volver»', async () => {
      await renderSignedOutAt('/settings/image');

      await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });
      expect(`${window.location.pathname}${window.location.search}`).toBe(
        '/sign-in?next=%2Fsettings%2Fimage',
      );
    });

    // D-PASSWORD: an account whose email is not verified only sees c7, also instead of c11.
    it('sends an account without its email verified from c11 to c7', async () => {
      await renderSignedInAt('/settings/alias', false);

      await screen.findByRole('heading', { level: 1, name: 'Revisa tu correo' });
      expect(window.location.pathname).toBe('/verify-email');
    });

    it('sends whoever is signed out from c11 to c1, with the way back to it', async () => {
      await renderSignedOutAt('/settings/alias');

      await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });
      expect(`${window.location.pathname}${window.location.search}`).toBe(
        '/sign-in?next=%2Fsettings%2Falias',
      );
    });

    it('signs out on this device, and c1 says so', async () => {
      const identity = await renderSignedInAt('/verify-email', false);
      await screen.findByRole('heading', { level: 1, name: 'Revisa tu correo' });

      fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));

      await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });
      await screen.findByText('has cerrado la sesión en este dispositivo.', { exact: false });
      expect(identity.auth.signOut).toHaveBeenCalledOnce();
      expect(`${window.location.pathname}${window.location.search}`).toBe('/sign-in');
    });
  });

  // G2 § 15, c13 and c14 (D-DELETE, D-DELETESCREENS), at their addresses of ADR-0012, loaded apart,
  // each with the focus on its title and no «Volver» in the header: their ways back are «Volver»
  // and «Cancelar» of the screen.
  describe('at the screens to delete the account', () => {
    beforeEach(() => {
      vi.stubGlobal('scrollTo', vi.fn());
    });

    const ACCOUNT = {
      alias: 'maria',
      emailVerified: true,
      timeZone: 'Europe/Madrid',
      pendingTimeZone: null,
      onboardingAnswer: 'gusto',
      aliasChange: { allowed: true, firstAllowedOn: '2026-12-01' },
      accessibility: null,
      avatar: { kind: 'initial' },
    };

    it('opens c13 from «Borrar la cuenta» of Ajustes, and then c14 with «Continuar»', async () => {
      const identity = fakeIdentity();
      const session = createSession(() => Promise.resolve(identity.auth));
      renderAt('/settings', session, () => Promise.resolve(Response.json(ACCOUNT)));
      await act(settle);
      act(() => {
        identity.emit(fakeUser());
      });
      fireEvent.click(await screen.findByRole('link', { name: 'Borrar la cuenta' }));

      const title = await screen.findByRole('heading', { level: 1, name: 'Borrar la cuenta' });
      expect(window.location.pathname).toBe('/settings/delete-account');
      expect(document.activeElement).toBe(title);
      expect(document.title).toBe('Borrar la cuenta · Cocotta');
      expect(within(screen.getByRole('banner')).queryByRole('link', { name: 'Volver' })).toBeNull();

      fireEvent.click(await screen.findByRole('button', { name: 'Continuar' }));

      const confirm = await screen.findByRole('heading', {
        level: 1,
        name: 'Confirma que eres tú',
      });
      expect(window.location.pathname).toBe('/settings/delete-account/confirm');
      expect(document.activeElement).toBe(confirm);
      expect(document.title).toBe('Confirma que eres tú · Cocotta');
      expect(within(screen.getByRole('banner')).queryByRole('link', { name: 'Volver' })).toBeNull();
    });

    it('sends to c13 whoever opens c14 without passing c13, in its place in the history', async () => {
      const identity = fakeIdentity();
      const session = createSession(() => Promise.resolve(identity.auth));
      renderAt('/settings/delete-account/confirm', session, () =>
        Promise.resolve(Response.json(ACCOUNT)),
      );
      await act(settle);
      act(() => {
        identity.emit(fakeUser());
      });

      await screen.findByRole('heading', { level: 1, name: 'Borrar la cuenta' });
      expect(window.location.pathname).toBe('/settings/delete-account');
    });

    it.each(['/settings/delete-account', '/settings/delete-account/confirm'])(
      'sends an account without its email verified from %s to c7',
      async (path) => {
        await renderSignedInAt(path, false);

        await screen.findByRole('heading', { level: 1, name: 'Revisa tu correo' });
        expect(window.location.pathname).toBe('/verify-email');
      },
    );

    it.each([
      ['/settings/delete-account', '/sign-in?next=%2Fsettings%2Fdelete-account'],
      ['/settings/delete-account/confirm', '/sign-in?next=%2Fsettings%2Fdelete-account%2Fconfirm'],
    ])('sends whoever is signed out from %s to c1, with the way back to it', async (path, to) => {
      await renderSignedOutAt(path);

      await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });
      expect(`${window.location.pathname}${window.location.search}`).toBe(to);
    });
  });

  // D-PASSWORD and ADR-0012: an account whose email is not verified only sees c7, from any address,
  // in place of that address. The public home page is no exception, once the page knows who it is.
  describe('with an account whose email is not verified', () => {
    beforeEach(() => {
      vi.stubGlobal('scrollTo', vi.fn());
    });

    it('shows c7 in place of the home page', async () => {
      await renderSignedInAt('/', false);

      await screen.findByRole('heading', { level: 1, name: 'Revisa tu correo' });
      expect(window.location.pathname).toBe('/verify-email');
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    });

    it('shows c7 in place of an address that the app does not know', async () => {
      await renderSignedInAt('/no/such/page', false);

      await screen.findByRole('heading', { level: 1, name: 'Revisa tu correo' });
      expect(window.location.pathname).toBe('/verify-email');
    });

    // The home page asks the API for its status as soon as it mounts: no request means that it
    // never did, not even for one paint.
    it('stays on c7 when «Cocotta» is pressed, and the home page never mounts', async () => {
      await renderSignedInAt('/verify-email', false);
      await screen.findByRole('heading', { level: 1, name: 'Revisa tu correo' });

      fireEvent.click(homeLink());

      await screen.findByRole('heading', { level: 1, name: 'Revisa tu correo' });
      expect(window.location.pathname).toBe('/verify-email');
      expect(vi.mocked(globalThis.fetch)).not.toHaveBeenCalled();
    });

    it('sends it from c1 on to c7, as c1 sends whoever arrives signed in home', async () => {
      await renderSignedInAt('/sign-in', false);

      await screen.findByRole('heading', { level: 1, name: 'Revisa tu correo' });
      expect(`${window.location.pathname}${window.location.search}`).toBe('/verify-email');
      expect(screen.queryByRole('heading', { level: 1, name: 'Iniciar sesión' })).toBeNull();
    });
  });

  // D-EMAILPAGE: the page of Google verifies the email, and its button opens `/verify-email` in a new
  // load of the page, with a session whose ID token still says that the email is not verified.
  describe('back from the page of Google, with the email verified', () => {
    beforeEach(() => {
      vi.stubGlobal('scrollTo', vi.fn());
    });

    /**
     * Opens the app at `path` once the SDK has said that the person is verified and their token is
     * not. `renew` says how taking the new token ends. The API knows the account, whose question of
     * onboarding has no answer.
     */
    async function comeBackAt(path: string, renew: () => Promise<void>) {
      const identity = fakeIdentity();
      const person = fakeUser();
      identity.auth.refreshUser.mockImplementationOnce(() => renew().then(() => person));
      renderAt(
        path,
        createSession(() => Promise.resolve(identity.auth)),
        (request) =>
          Promise.resolve(
            new URL(request.url).pathname === '/me'
              ? Response.json({
                  alias: 'demo',
                  emailVerified: true,
                  timeZone: 'Europe/Madrid',
                  pendingTimeZone: null,
                  onboardingAnswer: null,
                  aliasChange: { allowed: true, firstAllowedOn: '2026-12-07' },
                  accessibility: null,
                  avatar: { kind: 'initial' },
                })
              : Response.json({ status: 'ok' }),
          ),
      );
      await act(settle);
      act(() => {
        identity.emit(person, true);
      });
      await act(settle);
    }

    it('asks the API for nothing until it has the new token, and then leads to 17a', async () => {
      const renewal = deferred<undefined>();
      await comeBackAt('/verify-email', () => renewal.promise);

      expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
      expect(vi.mocked(globalThis.fetch)).not.toHaveBeenCalled();

      renewal.resolve(undefined);

      await screen.findByRole('heading', { level: 1, name: '¿Cómo sueles cocinar?' });
      expect(window.location.pathname).toBe('/onboarding');
    });

    it('stays at any other address that needs a session, without passing through c7', async () => {
      const renewal = deferred<undefined>();
      await comeBackAt('/settings', () => renewal.promise);
      expect(window.location.pathname).toBe('/settings');

      renewal.resolve(undefined);

      await screen.findByRole('heading', { level: 1, name: /^(Perfil|@maria)$/ });
      expect(window.location.pathname).toBe('/settings');
    });

    it('stays on c7 when the new token does not arrive, and «Ya lo verifiqué» leads on', async () => {
      await comeBackAt('/verify-email', () =>
        Promise.reject(new CodedError(CODES.IDENTITY_NETWORK_FAILED)),
      );
      await screen.findByRole('heading', { level: 1, name: 'Revisa tu correo' });
      expect(vi.mocked(globalThis.fetch)).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: 'Ya lo verifiqué' }));

      await screen.findByRole('heading', { level: 1, name: '¿Cómo sueles cocinar?' });
      expect(window.location.pathname).toBe('/onboarding');
    });
  });

  // G2 § 4, 17a and 17b, at `/onboarding` (D-ONBOARDINGROUTE): loaded apart, inside the routes with
  // a session and the email verified.
  describe('at the question of onboarding', () => {
    beforeEach(() => {
      vi.stubGlobal('scrollTo', vi.fn());
    });

    it('shows 17a to an account whose email is verified, named in the tab', async () => {
      await renderSignedInAt('/onboarding', true);

      const title = await screen.findByRole('heading', { level: 1, name: '¿Cómo sueles cocinar?' });
      expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 })).toBe(title);
      expect(screen.getByRole('radiogroup', { name: '¿Cómo sueles cocinar?' })).toBeDefined();
      expect(window.location.pathname).toBe('/onboarding');
      expect(document.title).toBe('¿Cómo sueles cocinar? · Cocotta');
    });

    it('saves the answer with the API client of the page, and then goes home', async () => {
      window.history.replaceState(null, '', '/onboarding');
      // The client of the page reads `fetch` when it is made, so the API answers from the start:
      // the account after the change to `PATCH /me`, and the status of the API on the home page.
      const fetch = vi.fn((request: Request) =>
        Promise.resolve(
          new URL(request.url).pathname === '/me'
            ? Response.json({
                alias: 'demo',
                emailVerified: true,
                timeZone: 'Europe/Madrid',
                pendingTimeZone: null,
                onboardingAnswer: 'gusto',
                aliasChange: { allowed: true, firstAllowedOn: '2026-12-07' },
                accessibility: null,
                avatar: { kind: 'initial' },
              })
            : Response.json({ status: 'ok' }),
        ),
      );
      vi.stubGlobal('fetch', fetch);
      const identity = fakeIdentity();
      const session = createSession(() => Promise.resolve(identity.auth));
      render(<App apiClient={createApiClient('http://api.test', session)} session={session} />);
      await act(settle);
      act(() => {
        identity.emit(fakeUser({ emailVerified: true }));
      });
      await screen.findByRole('heading', { level: 1, name: '¿Cómo sueles cocinar?' });

      fireEvent.click(screen.getByRole('radio', { name: 'Cocino por gusto o de vez en cuando' }));
      fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

      await screen.findByRole('heading', { level: 1, name: 'Cocotta' });
      expect(window.location.pathname).toBe('/');
      const saved = fetch.mock.calls.find(([request]) => request.method === 'PATCH')?.[0];
      await expect(saved?.json()).resolves.toEqual({ onboardingAnswer: 'gusto' });
    });

    it('sends an account without its email verified to c7 instead', async () => {
      await renderSignedInAt('/onboarding', false);

      await screen.findByRole('heading', { level: 1, name: 'Revisa tu correo' });
      expect(window.location.pathname).toBe('/verify-email');
    });

    it('sends whoever is signed out to c1, with the way back to the question', async () => {
      await renderSignedOutAt('/onboarding');

      await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });
      expect(`${window.location.pathname}${window.location.search}`).toBe(
        '/sign-in?next=%2Fonboarding',
      );
    });
  });

  // D-ACCSYNC and D-ACCSYNCFAIL: the choices of ACC-1 go with the account, through the sync that
  // the page makes once, which the sheet, c1 and the session reach.
  describe('with the choices of ACC-1 and the account', () => {
    const SYSTEM: AccessibilityChoices = {
      theme: 'system',
      contrast: 'system',
      motion: 'system',
      textScale: 1,
    };
    const ACCOUNT: AccessibilityChoices = { ...SYSTEM, contrast: 'more', textScale: 1.25 };
    let kept: AccessibilityChoices;
    let mark: string | null;
    const save = vi.fn((choices: AccessibilityChoices) => {
      kept = choices;
      return choices;
    });

    /** The API: the account after `GET /me` and `PATCH /me`, and the status on the home page. */
    function answerAll(accessibility: AccessibilityChoices | null) {
      return (request: Request) =>
        Promise.resolve(
          new URL(request.url).pathname === '/me'
            ? Response.json({
                alias: 'demo',
                emailVerified: true,
                timeZone: 'Europe/Madrid',
                pendingTimeZone: null,
                onboardingAnswer: 'gusto',
                aliasChange: { allowed: true, firstAllowedOn: '2026-12-07' },
                accessibility,
                avatar: { kind: 'initial' },
              })
            : Response.json({ status: 'ok' }),
        );
    }

    /** What each `PATCH /me` carried, in order. */
    async function patched(): Promise<unknown[]> {
      const fetch = vi.mocked(globalThis.fetch as (request: Request) => Promise<Response>);
      const requests = fetch.mock.calls
        .map(([request]) => request)
        .filter((request) => request.method === 'PATCH');
      return Promise.all(requests.map((request) => request.clone().json()));
    }

    beforeEach(() => {
      vi.stubGlobal('scrollTo', vi.fn());
      Element.prototype.scrollIntoView = vi.fn();
      kept = SYSTEM;
      mark = null;
      save.mockClear();
      window.cocottaAccessibility = {
        read: () => kept,
        save,
        subscribe: () => () => undefined,
        pendingAccount: () => mark,
        markPending: (account) => {
          mark = account;
        },
        clearPending: (account) => {
          if (mark === account) mark = null;
        },
      };
    });

    it('sends each choice of the sheet to the account of the session', async () => {
      const identity = fakeIdentity();
      const session = createSession(() => Promise.resolve(identity.auth));
      renderAt('/', session, answerAll(null));
      await act(settle);
      act(() => {
        identity.emit(fakeUser());
      });

      fireEvent.click(
        within(screen.getByRole('banner')).getByRole('button', { name: 'Accesibilidad' }),
      );
      fireEvent.click(screen.getByRole('radio', { name: 'Reducido' }));
      await act(settle);

      expect(await patched()).toEqual([{ accessibility: { ...SYSTEM, motion: 'reduce' } }]);
      expect(mark).toBeNull();
    });

    it('applies the choices of the account when c1 signs in', async () => {
      const identity = fakeIdentity();
      const session = createSession(() => Promise.resolve(identity.auth));
      renderAt('/sign-in', session, answerAll(ACCOUNT));
      await act(settle);
      act(() => {
        identity.emit(null);
      });
      const main = within(screen.getByRole('main'));
      fireEvent.change(await main.findByRole('textbox', { name: 'Correo electrónico' }), {
        target: { value: 'demo@example.com' },
      });
      fireEvent.change(main.getByLabelText('Contraseña', { selector: 'input' }), {
        target: { value: 'tomate azul lunes cuchara' },
      });
      fireEvent.click(main.getByRole('button', { name: 'Iniciar sesión' }));

      await screen.findByRole('heading', { level: 1, name: 'Cocotta' });
      expect(save).toHaveBeenCalledExactlyOnceWith(ACCOUNT);
      expect(await patched()).toEqual([]);
    });

    it('sends what waits for the account when the page opens with its session', async () => {
      mark = FAKE_UID;

      // The API never answers here, so the choices keep waiting.
      await renderSignedInAt('/', true);
      await act(settle);

      expect(await patched()).toEqual([{ accessibility: SYSTEM }]);
      expect(mark).toBe(FAKE_UID);
    });
  });

  // G2 § 16: the recipes of whoever is signed in.
  describe('at the recipes', () => {
    beforeEach(() => {
      vi.stubGlobal('scrollTo', vi.fn());
    });

    it('opens «Tu recetario» from its tab, and «Mis recetas» from it, which goes back to it', async () => {
      const back = () => within(screen.getByRole('banner')).queryByRole('link', { name: 'Volver' });
      await renderSignedInAt('/', true);

      fireEvent.click(screen.getByRole('link', { name: 'Recetario' }));
      const cookbook = await screen.findByRole('heading', { level: 1, name: 'Tu recetario' });
      expect(window.location.pathname).toBe('/cookbook');
      expect(document.activeElement).toBe(cookbook);
      expect(back()).toBeNull();
      fireEvent.click(screen.getByRole('link', { name: 'Mis recetas' }));

      const title = await screen.findByRole('heading', { level: 1, name: 'Mis recetas' });
      expect(window.location.pathname).toBe('/recipes');
      expect(document.activeElement).toBe(title);
      expect(back()?.getAttribute('href')).toBe('/cookbook');
    });

    it('opens the page of a recipe, whose «Volver» goes to «Mis recetas»', async () => {
      await renderSignedInAt('/recipes/one', true);

      await screen.findByText(/cargando la receta/);
      fireEvent.click(within(screen.getByRole('banner')).getByRole('link', { name: 'Volver' }));

      await screen.findByRole('heading', { level: 1, name: 'Mis recetas' });
      expect(window.location.pathname).toBe('/recipes');
    });

    // ADR-0018 § 7: the same address for everyone.
    it('opens the page of a recipe without a session, whose «Volver» goes home', async () => {
      await renderSignedOutAt('/recipes/one');

      await screen.findByText(/cargando la receta/);
      expect(window.location.pathname).toBe('/recipes/one');
      const back = within(screen.getByRole('banner')).getByRole('link', { name: 'Volver' });
      expect(back.getAttribute('href')).toBe('/');
    });

    it('goes back to where the card was when a card opened it', async () => {
      await renderSignedInAt('/recipes/one', true);
      act(() => {
        window.history.replaceState(FROM_CARD_STATE, '', '/recipes/one');
      });
      const goBack = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);

      fireEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Volver' }));

      expect(goBack).toHaveBeenCalledOnce();
      goBack.mockRestore();
    });

    it('opens a public profile without a session, whose «Volver» goes home', async () => {
      await renderSignedOutAt('/@marta_cocina');

      await screen.findByText(/cargando recetas/);
      expect(window.location.pathname).toBe('/@marta_cocina');
      const back = within(screen.getByRole('banner')).getByRole('link', { name: 'Volver' });
      expect(back.getAttribute('href')).toBe('/');
    });

    it('opens the form of a new recipe, and not the page of one called «new»', async () => {
      await renderSignedInAt('/recipes/new', true);

      await screen.findByRole('heading', { level: 1, name: 'Nueva receta' });
      const back = within(screen.getByRole('banner')).getByRole('link', { name: 'Volver' });
      expect(back.getAttribute('href')).toBe('/recipes');
    });

    it('opens the form that changes a recipe, whose «Volver» goes to its page', async () => {
      await renderSignedInAt('/recipes/one/edit', true);

      await screen.findByText(/cargando la receta/);
      const back = within(screen.getByRole('banner')).getByRole('link', { name: 'Volver' });
      expect(back.getAttribute('href')).toBe('/recipes/one');
    });

    // D-PUBLISHFLOW: the review of a recipe goes back to the screen that opened it.
    describe('its review', () => {
      const back = () => within(screen.getByRole('banner')).getByRole('button', { name: 'Volver' });

      it('goes back in the history to the screen that opened it', async () => {
        await renderSignedInAt('/recipes/one', true);
        act(() => {
          window.history.pushState(FROM_RECIPE_STATE, '', '/recipes/one/review');
        });
        const goBack = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);

        fireEvent.click(back());

        expect(goBack).toHaveBeenCalledOnce();
        goBack.mockRestore();
      });

      it('goes to the page of the recipe when nothing of the app opened it', async () => {
        await renderSignedInAt('/recipes/one/review', true);
        await screen.findByText(/cargando la receta/);
        const entries = window.history.length;

        fireEvent.click(back());

        expect(window.location.pathname).toBe('/recipes/one');
        expect(window.history).toHaveLength(entries);
      });
    });

    it.each([
      ['/recipes/new', '/sign-in?next=%2Frecipes%2Fnew'],
      ['/recipes/one/edit', '/sign-in?next=%2Frecipes%2Fone%2Fedit'],
      ['/recipes/one/review', '/sign-in?next=%2Frecipes%2Fone%2Freview'],
    ])('sends whoever is signed out from %s to c1, with the way back to it', async (path, to) => {
      await renderSignedOutAt(path);

      await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });
      expect(`${window.location.pathname}${window.location.search}`).toBe(to);
    });
  });

  // G2 § 15, c10, and u3 of M4: the tab «Perfil» opens Ajustes at `/settings`, loaded apart, only for
  // an account whose email is verified.
  describe('at Ajustes', () => {
    beforeEach(() => {
      vi.stubGlobal('scrollTo', vi.fn());
    });

    it('opens from the tab «Perfil», with the focus on its title and no «Volver»', async () => {
      await renderSignedInAt('/', true);

      fireEvent.click(screen.getByRole('link', { name: 'Perfil' }));

      const title = await screen.findByRole('heading', { level: 1, name: 'Perfil' });
      expect(window.location.pathname).toBe('/settings');
      expect(document.activeElement).toBe(title);
      expect(document.title).toBe('Perfil · Cocotta');
      expect(within(screen.getByRole('banner')).queryByRole('link', { name: 'Volver' })).toBeNull();
    });

    // D-PASSWORD: an account whose email is not verified only sees c7.
    it('sends an account without its email verified to c7 instead', async () => {
      await renderSignedInAt('/settings', false);

      await screen.findByRole('heading', { level: 1, name: 'Revisa tu correo' });
      expect(window.location.pathname).toBe('/verify-email');
      expect(screen.queryByRole('heading', { name: 'Ajustes' })).toBeNull();
    });

    // D-ACCSYNC: Ajustes opens the one sheet of the header, and the focus goes back to its button.
    it('opens the sheet of the header from «Abrir los ajustes de accesibilidad», and gives the focus back', async () => {
      const identity = fakeIdentity();
      const session = createSession(() => Promise.resolve(identity.auth));
      renderAt('/settings', session, () =>
        Promise.resolve(
          Response.json({
            alias: 'maria',
            emailVerified: true,
            timeZone: 'Europe/Madrid',
            pendingTimeZone: null,
            onboardingAnswer: 'gusto',
            aliasChange: { allowed: true, firstAllowedOn: '2026-12-01' },
            accessibility: null,
            avatar: { kind: 'initial' },
          }),
        ),
      );
      await act(settle);
      act(() => {
        identity.emit(fakeUser());
      });
      const opener = await screen.findByRole('button', {
        name: 'Abrir los ajustes de accesibilidad',
      });

      fireEvent.click(opener);

      const sheet = screen.getByRole('dialog', { name: 'Accesibilidad' });
      expect(screen.getAllByRole('dialog')).toHaveLength(1);
      // With a session, the note says that the choices go to the account (D-ACCSYNC).
      const note = document.getElementById(sheet.getAttribute('aria-describedby') ?? '');
      expect(note?.textContent).toMatch(
        /^Los cambios se aplican al momento y se guardan en tu cuenta/,
      );
      fireEvent.click(within(sheet).getByRole('button', { name: 'Cerrar' }));
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(document.activeElement).toBe(opener);
    });

    it('signs out on this device, and c1 says so', async () => {
      const identity = await renderSignedInAt('/settings', true);
      fireEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));

      await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });
      await screen.findByText('has cerrado la sesión en este dispositivo.', { exact: false });
      expect(identity.auth.signOut).toHaveBeenCalledOnce();
      expect(`${window.location.pathname}${window.location.search}`).toBe('/sign-in');
    });
  });

  // c1 to c9 of M4: the collections of whoever is signed in.
  describe('at the collections', () => {
    beforeEach(() => {
      vi.stubGlobal('scrollTo', vi.fn());
    });
    const back = () => within(screen.getByRole('banner')).getByRole('link', { name: 'Volver' });

    it('opens one, whose «Volver» goes to «Tu recetario»', async () => {
      await renderSignedInAt('/collections/dinners', true);

      await screen.findByText(/cargando la colección/);
      expect(back().getAttribute('href')).toBe('/cookbook');
    });

    it('opens the form of a new one, and not the page of one called «new»', async () => {
      await renderSignedInAt('/collections/new', true);

      await screen.findByRole('heading', { level: 1, name: 'Nueva colección' });
      expect(back().getAttribute('href')).toBe('/cookbook');
    });

    it('goes back from its form to its page', async () => {
      await renderSignedInAt('/collections/dinners/edit', true);

      await screen.findByText(/cargando la colección/);
      expect(back().getAttribute('href')).toBe('/collections/dinners');
    });

    // ADR-0019 § 4: the same address for everyone.
    it('opens one without a session, whose «Volver» goes home', async () => {
      await renderSignedOutAt('/collections/one');

      await screen.findByText(/cargando la colección/);
      expect(window.location.pathname).toBe('/collections/one');
      expect(back().getAttribute('href')).toBe('/');
      const header = within(screen.getByRole('banner'));
      expect(header.getByRole('link', { name: 'Iniciar sesión' }).getAttribute('href')).toBe(
        '/sign-in?next=%2Fcollections%2Fone',
      );
    });

    it('goes back to the profile that opened it', async () => {
      await renderSignedInAt('/collections/one', true);
      act(() => {
        window.history.replaceState(FROM_CARD_STATE, '', '/collections/one');
      });

      expect(
        within(screen.getByRole('banner')).getByRole('button', { name: 'Volver' }),
      ).toBeDefined();
    });

    it.each(['/collections/new', '/collections/one/edit'])(
      'sends whoever is signed out from %s to c1, with the way back to it',
      async (path) => {
        await renderSignedOutAt(path);

        await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });
        expect(`${window.location.pathname}${window.location.search}`).toBe(
          `/sign-in?next=${encodeURIComponent(path)}`,
        );
      },
    );
  });

  // The tab bar (D-NAVKEYS): in every screen of the four tabs, with a session or without it, and never
  // while the person writes a recipe, enters their account or changes it.
  describe('the tab bar', () => {
    beforeEach(() => {
      vi.stubGlobal('scrollTo', vi.fn());
    });
    const bar = () => screen.queryByRole('navigation', { name: 'Principal' });
    const open = () => bar()?.querySelector('[aria-current="page"]')?.textContent;

    it.each([
      ['/', 'Explorar'],
      ['/explore/collections', 'Explorar'],
      ['/explore/quick', 'Explorar'],
      ['/@marta', 'Explorar'],
      ['/recipes/one', 'Explorar'],
      ['/search', 'Buscar'],
      ['/cookbook', 'Recetario'],
      ['/recipes', 'Recetario'],
      ['/settings', 'Perfil'],
    ])('at %s, without a session, says that %s is open', async (path, tab) => {
      await renderSignedOutAt(path);

      expect(open()).toBe(tab);
    });

    // The home page has all of «Novedades» since D-EXPLORETABS.
    it('takes the old address of «Novedades» to the home page', async () => {
      await renderSignedOutAt('/explore/latest');

      expect(window.location.pathname).toBe('/');
      expect(open()).toBe('Explorar');
    });

    it.each(['/', '/explore/collections'])(
      'goes to the top of Explorar from %s, and to its recipes',
      async (path) => {
        await renderSignedOutAt(path);
        const scrollTo = vi.fn();
        vi.stubGlobal('scrollTo', scrollTo);

        fireEvent.click(within(bar() as HTMLElement).getByRole('link', { name: 'Explorar' }));

        expect(scrollTo).toHaveBeenCalledExactlyOnceWith(0, 0);
        expect(window.location.pathname).toBe('/');
      },
    );

    // As «Volver» of the header, which goes to the same place.
    it('says that a recipe is of «Recetario» with a session, unless a card opened it', async () => {
      await renderSignedInAt('/recipes/one', true);
      expect(open()).toBe('Recetario');

      act(() => {
        window.history.pushState(FROM_CARD_STATE, '', '/recipes/two');
      });
      expect(open()).toBe('Explorar');

      act(() => {
        window.history.pushState(FROM_SEARCH_STATE, '', '/recipes/three');
      });
      expect(open()).toBe('Buscar');

      act(() => {
        window.history.pushState(FROM_COOKBOOK_STATE, '', '/recipes/four');
      });
      expect(open()).toBe('Recetario');
    });

    it('says that a collection is of «Recetario»', async () => {
      await renderSignedInAt('/collections/one', true);
      expect(open()).toBe('Recetario');
    });

    it('says that one that a profile opens is of «Explorar»', async () => {
      await renderSignedInAt('/collections/one', true);
      act(() => {
        window.history.replaceState(FROM_CARD_STATE, '', '/collections/one');
      });
      expect(open()).toBe('Explorar');
    });

    it.each([
      '/recipes/new',
      '/recipes/one/edit',
      '/collections/new',
      '/collections/one/edit',
      '/settings/alias',
      '/settings/image',
    ])('is not there at %s', async (path) => {
      await renderSignedInAt(path, true);

      expect(bar()).toBeNull();
    });

    it.each(['/sign-in', '/sign-up', '/reset-password'])('is not there at %s', async (path) => {
      await renderSignedOutAt(path);

      expect(bar()).toBeNull();
    });

    it('comes after the content, and goes to each screen without loading the page', async () => {
      await renderSignedOutAt('/');
      const place = screen.getByRole('main').compareDocumentPosition(bar() as HTMLElement);
      expect(place & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

      const stays = fireEvent.click(screen.getByRole('link', { name: 'Buscar' }));

      expect(stays).toBe(false);
      expect(window.location.pathname).toBe('/search');
      const title = await screen.findByRole('heading', { level: 1, name: 'Buscar' });
      expect(document.activeElement).toBe(title);
    });

    // s1 of M4: nobody is sent away from a tab that they have just pressed.
    it.each([
      ['Recetario', '/cookbook'],
      ['Perfil', '/settings'],
    ])('without a session, «%s» offers signing in and coming back to it', async (tab, path) => {
      await renderSignedOutAt('/');

      fireEvent.click(screen.getByRole('link', { name: tab }));

      const title = screen.getByRole('heading', { level: 1, name: 'Tu recetario' });
      expect(document.activeElement).toBe(title);
      expect(window.location.pathname).toBe(path);
      expect(screen.getByText('Inicia sesión para guardar y publicar tus recetas.')).toBeDefined();
      // The only one: the header does not say it too.
      expect(screen.getByRole('link', { name: 'Iniciar sesión' }).getAttribute('href')).toBe(
        `/sign-in?next=${encodeURIComponent(path)}`,
      );
    });
  });

  // G2 § 15, c15: the API answered 401 to the person still signed in. c15 takes the place of the
  // content of the screen, at the same address, loaded apart, and the header stays.
  describe('when the API refuses the session', () => {
    beforeEach(() => {
      vi.stubGlobal('scrollTo', vi.fn());
    });

    it('shows c15 in place of the screen, under the same header, with the focus on its title', async () => {
      const identity = fakeIdentity();
      const session = createSession(() => Promise.resolve(identity.auth));
      renderAt('/', session);
      await act(settle);
      const person = fakeUser();
      act(() => {
        identity.emit(person);
      });

      act(() => {
        session.expire(person);
      });

      const title = await screen.findByRole('heading', {
        level: 1,
        name: 'Tu sesión ha caducado',
      });
      expect(within(screen.getByRole('main')).getAllByRole('heading', { level: 1 })).toEqual([
        title,
      ]);
      expect(screen.getByRole('button', { name: 'Accesibilidad' })).toBeDefined();
      expect(homeLink()).toBeDefined();
      expect(document.activeElement).toBe(title);
      expect(window.location.pathname).toBe('/');
    });
  });

  // WCAG 2.4.2 and D-T10TEXTS: the tab names the screen, «{pantalla} · Cocotta», but the home page.
  describe('in the tab of the browser', () => {
    beforeEach(() => {
      vi.stubGlobal('scrollTo', vi.fn());
    });

    it('keeps «Cocotta» on the home page', () => {
      renderAt('/');

      expect(document.title).toBe('Cocotta');
    });

    it('names the sign-in screen', async () => {
      await renderSignedOutAt('/sign-in');
      await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });

      expect(document.title).toBe('Iniciar sesión · Cocotta');
    });
  });

  // G2 § 15, «Medidas de la página» (D-FORMLAYOUT): a form page has `space.gutter` on each side, as
  // its template gives it. The page around it adds none, so a phone shows one gutter and not two;
  // the header takes its own from the page, and the home page from its styles.
  describe('with its gutters', () => {
    const TOKENS = {
      'space.gutter': '16px',
      'space.section': '28px',
      'space.stack-sm': '8px',
      'space.stack-lg': '16px',
    };

    beforeEach(() => {
      vi.stubGlobal('scrollTo', vi.fn());
      stylePage(cssOf('app/app.module.css'), styles, TOKENS);
      stylePage(cssOf('features/recipes/home-view.module.css'), homeStyles, TOKENS);
    });

    afterEach(clearPageStyles);

    it('adds no gutter around the column of a form page', async () => {
      await renderSignedOutAt('/sign-in');
      const title = await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' });
      // The title, inside its intro, inside the column of `FormPage`.
      const column = title.parentElement?.parentElement;

      const sides: string[] = [];
      for (let around = column?.parentElement; around; around = around.parentElement) {
        const style = getComputedStyle(around);
        sides.push(style.paddingLeft, style.paddingRight);
      }

      expect(sides.length).toBeGreaterThan(0);
      expect(new Set(sides)).toEqual(new Set(['0px']));
    });

    it('gives the header and the home page one gutter on each side', () => {
      renderAt('/');

      const header = getComputedStyle(screen.getByRole('banner'));
      const home = getComputedStyle(
        screen
          .getByRole('heading', { level: 1 })
          .closest(`.${String(homeStyles.screen)}`) as Element,
      );
      expect([header.paddingLeft, header.paddingRight]).toEqual(['16px', '16px']);
      expect([home.paddingLeft, home.paddingRight]).toEqual(['16px', '16px']);
    });
  });

  it('keeps the page on screen when the API is unreachable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    );

    render(<App apiClient={createApiClient('http://api.test')} session={unknownSession()} />);

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Cocotta');
    expect(await failureShown()).toContain('no hemos podido cargar las recetas');
    expect(screen.getByRole('main')).toBeDefined();
  });

  it('hands its reporter of errors to the home page', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json({ status: 'down' }))),
    );
    const reportError = vi.fn<ReportHandledError>();

    render(
      <App
        apiClient={createApiClient('http://api.test')}
        session={unknownSession()}
        reportError={reportError}
      />,
    );
    await failureShown();

    expect(reportError).toHaveBeenCalledWith(expect.any(CodedError));
  });
});
