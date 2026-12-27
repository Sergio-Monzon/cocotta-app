import { setTimeout as delay } from 'node:timers/promises';

import { expect, test, type Page } from '@playwright/test';

import {
  deleteAccountRow,
  refuseTheSession,
  signInWith,
  signUpUnverified,
} from '../support/accounts';
import { API_URL, WEB_URL } from '../support/environment';
import { PUBLIC_RECIPES_URL } from '../support/home';
import { answerReadmeOnboarding, readmeCredentials } from '../support/readme-account';

// The session of the web against the Auth emulator of Compose and the API (G2 § 15): «Perfil» and
// Ajustes (c10 and c16), signing out on this device (D-AUTHEXTRA) and the expired session (c15).
// No service worker: these tests are about the screens and the session, and the worker has its own.
test.use({ serviceWorkers: 'block' });

/** The title of the screen that is open, its one `h1`. */
function screenTitle(page: Page) {
  return page.getByRole('main').getByRole('heading', { level: 1 });
}

test.describe('Ajustes and signing out', () => {
  test('opens Ajustes from «Perfil», signs out on this device, and c1 says so', async ({
    page,
  }) => {
    await answerReadmeOnboarding();
    await page.goto('/sign-in');
    await signInWith(page, await readmeCredentials());
    await expect(page).toHaveURL(`${WEB_URL}/`);

    await page.getByRole('link', { name: 'Perfil', exact: true }).click();

    await expect(page).toHaveURL(`${WEB_URL}/settings`);
    await expect(page.getByRole('heading', { level: 2, name: 'Ajustes' })).toBeVisible();
    await expect(screenTitle(page)).toBeFocused();
    await expect(page).toHaveTitle(/^@\S+ · Cocotta$/);
    await expect(page.getByRole('main').getByRole('heading', { level: 3 })).toHaveText([
      'Tu imagen',
      'Alias',
      '¿Cómo sueles cocinar?',
      'Zona horaria',
      'Accesibilidad',
      'Cuenta',
    ]);
    await expect(page.getByRole('banner').getByRole('link', { name: 'Volver' })).toHaveCount(0);

    await page.getByRole('main').getByRole('button', { name: 'Cerrar sesión' }).click();

    // Nothing about the person in the address: the signal travels in the state of the history.
    await expect(page).toHaveURL(`${WEB_URL}/sign-in`);
    await expect(
      page.getByRole('main').getByRole('status').filter({ hasText: 'has cerrado la sesión' }),
    ).toHaveText('Info: has cerrado la sesión en este dispositivo.');
    await expect(
      page.getByRole('banner').getByRole('link', { name: 'Iniciar sesión' }),
    ).toBeVisible();
  });

  // The session opens while c1 still waits for `GET /me`. With «Atrás» then, to the tab that asked for a
  // session, Ajustes loads apart, and until it arrives React shows nothing and keeps c1 mounted
  // but hidden. When its wait ends, c1 must not send the person home. The delays make that order
  // certain: the account arrives before the screen. With the service worker blocked for this file,
  // the request for the screen reaches the network, and these routes see it.
  test('stays in Ajustes when the person goes back to it before signing in has finished', async ({
    page,
  }) => {
    await page.route(`${WEB_URL}/assets/settings-container-*.js`, async (route) => {
      await delay(3_000);
      await route.continue();
    });
    await page.route(`${API_URL}/me`, async (route) => {
      if (route.request().method() === 'GET') await delay(1_500);
      await route.continue();
    });
    await answerReadmeOnboarding();
    await page.goto('/settings');
    // s1 of M4.
    await expect(screenTitle(page)).toHaveText('Tu recetario');
    await page.getByRole('link', { name: 'Iniciar sesión' }).click();
    const account = page.waitForRequest(`${API_URL}/me`);
    await signInWith(page, await readmeCredentials());
    await account;

    await page.goBack();

    // The title first: the address is already that of Ajustes, and it only changes later, if c1 sends the person away.
    await expect(page.getByRole('heading', { level: 2, name: 'Ajustes' })).toBeVisible();
    await expect(page).toHaveURL(`${WEB_URL}/settings`);
    await expect(page).toHaveTitle(/^@\S+ · Cocotta$/);
  });
});

test.describe('When the API refuses the session (c15)', () => {
  // The account of the README is never deleted, so the 401 is the one that `refuseTheSession` gives
  // to the public recipes asked with its token, a request that the home page makes.
  test('shows c15 in place of the screen, and «Iniciar sesión otra vez» brings the person back', async ({
    page,
  }) => {
    await page.route(PUBLIC_RECIPES_URL, (route) =>
      route.request().headers().authorization === undefined
        ? route.continue()
        : refuseTheSession(route),
    );
    await answerReadmeOnboarding();
    await page.goto('/sign-in');
    await signInWith(page, await readmeCredentials());

    await expect(screenTitle(page)).toHaveText('Tu sesión ha caducado');
    await expect(screenTitle(page)).toBeFocused();
    await expect(page).toHaveURL(`${WEB_URL}/`);
    await expect(
      page.getByRole('banner').getByRole('button', { name: 'Accesibilidad' }),
    ).toBeVisible();

    // The header stays, and c15 stays on every screen while the session is refused.
    await page.getByRole('link', { name: 'Perfil', exact: true }).click();
    await expect(page).toHaveURL(`${WEB_URL}/settings`);
    await expect(screenTitle(page)).toHaveText('Tu sesión ha caducado');

    await page.getByRole('main').getByRole('button', { name: 'Iniciar sesión otra vez' }).click();

    await expect(page).toHaveURL(`${WEB_URL}/sign-in?next=%2Fsettings`);
    await expect(screenTitle(page)).toHaveText('Iniciar sesión');
    await page.unroute(PUBLIC_RECIPES_URL);
    await signInWith(page, await readmeCredentials());
    await expect(page).toHaveURL(`${WEB_URL}/settings`);
    await expect(page.getByRole('heading', { level: 2, name: 'Ajustes' })).toBeVisible();
  });

  // ADR-0011: «Borrar la cuenta» from another device deletes the row, and the guard of the API
  // answers 401 to the other sessions of the account on their next request. Its user stays in the
  // emulator here, so the SDK still renews its tokens, as it does for a while in Identity Platform.
  test('shows c15 to an account deleted here, and keeps it when another tab renews the token', async ({
    page,
    context,
    request,
  }) => {
    const account = await signUpUnverified(request);
    await page.goto('/sign-in');
    await signInWith(page, account);
    await expect(screenTitle(page)).toHaveText('Revisa tu correo');
    await deleteAccountRow(account.alias);

    // c7 asks the API for the account with a new token.
    await page.getByRole('main').getByRole('button', { name: 'Ya lo verifiqué' }).click();

    await expect(screenTitle(page)).toHaveText('Tu sesión ha caducado');
    await expect(screenTitle(page)).toBeFocused();
    await expect(page).toHaveURL(`${WEB_URL}/verify-email`);

    // T10.5: c15 stays while the SDK gives a new token to the same person, which depends on the SDK
    // keeping one `User` object. Another tab of the same person takes a new token, which the SDK
    // keeps in IndexedDB; the SDK of this tab reads it there, polling every 800 ms
    // (`_POLLING_INTERVAL_MS`), and hands the new token to this page with the same `User`.
    const other = await context.newPage();
    await other.goto('/verify-email');
    // Proof that the other tab really took a new token, which the SDK keeps in IndexedDB before
    // `getIdToken(true)` resolves: the request of «Ya lo verifiqué» to the token endpoint.
    const renewed = other.waitForResponse(
      (response) =>
        response.url().includes('/securetoken.googleapis.com/v1/token') && response.ok(),
    );
    await other.getByRole('main').getByRole('button', { name: 'Ya lo verifiqué' }).click();
    await renewed;
    await expect(screenTitle(other)).toHaveText('Tu sesión ha caducado');
    // A wait, and not a condition: this tab gives no signal when it hears of the new token. Its SDK
    // finds it by reading IndexedDB every 800 ms, sends no request (`_onStorageEvent` of
    // `@firebase/auth` 1.13.11 asks for the token without forcing it), and nothing on the page
    // changes unless the test fails. Six rounds of that polling, so a slow runner still gets there.
    await page.waitForTimeout(5_000);
    await expect(screenTitle(page)).toHaveText('Tu sesión ha caducado');
  });
});
