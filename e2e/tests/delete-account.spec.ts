import { expect, test, type Page, type Request } from '@playwright/test';

import {
  accountOf,
  aliasKeyIsKept,
  aliasKeyOf,
  idTokenOf,
  openProfileTab,
  signInWith,
  signsInToEmulator,
  signUpVerified,
} from '../support/accounts';
import { API_URL, WEB_URL } from '../support/environment';
import { readmeCredentials } from '../support/readme-account';

// Borrar la cuenta (G2 § 15, c13 and c14; D-DELETE, D-DELETESCREENS), at `/settings/delete-account`
// and `/settings/delete-account/confirm`, against the API and the Auth emulator of Compose, with
// accounts made for each test. The account of the README gets the same screens, and the API refuses
// to delete it: nothing here changes it. No service worker: these tests are about the screens, the
// session and the history.
test.use({ serviceWorkers: 'block', timezoneId: 'Europe/Madrid' });

const SETTINGS = `${WEB_URL}/settings`;
const DELETION = `${WEB_URL}/settings/delete-account`;
const CONFIRMATION = `${WEB_URL}/settings/delete-account/confirm`;

const title = (page: Page) => page.getByRole('main').getByRole('heading', { level: 1 });

/** Signs in on c1 and opens Ajustes with «Perfil». */
async function openSettings(
  page: Page,
  credentials: { email: string; password: string },
): Promise<void> {
  await page.goto('/sign-in');
  await signInWith(page, credentials);
  await expect(page).not.toHaveURL(`${WEB_URL}/sign-in`);
  await openProfileTab(page);
  await expect(page.getByRole('heading', { level: 2, name: 'Ajustes' })).toBeVisible();
}

/** Opens c13 from «Borrar la cuenta», at the end of Ajustes. */
async function openDeletion(
  page: Page,
  credentials: { email: string; password: string },
): Promise<void> {
  await openSettings(page, credentials);
  await page.getByRole('main').getByRole('link', { name: 'Borrar la cuenta' }).click();
  await expect(page).toHaveURL(DELETION);
  await expect(title(page)).toHaveText('Borrar la cuenta');
}

/** Opens c14 from «Continuar» of c13. */
async function openConfirmation(
  page: Page,
  credentials: { email: string; password: string },
): Promise<void> {
  await openDeletion(page, credentials);
  await page.getByRole('main').getByRole('button', { name: 'Continuar' }).click();
  await expect(page).toHaveURL(CONFIRMATION);
  await expect(title(page)).toHaveText('Confirma que eres tú');
}

// A hidden password has no role, and «Mostrar la contraseña» also says «contraseña».
const passwordField = (page: Page) =>
  page.getByRole('main').getByLabel('Contraseña', { exact: true });
const deleteButton = (page: Page) =>
  page.getByRole('main').getByRole('button', { name: 'Borrar la cuenta' });
/** The alert that has a message: the page keeps the empty ones of its states, to announce them. */
const shownAlert = (page: Page) =>
  page.getByRole('main').getByRole('alert').filter({ hasText: 'Error:' });

/** The `auth_time` of an ID token, the second of its sign-in, read from its payload. */
function authTimeOf(authorization: string | null): number {
  const payload = authorization?.replace(/^Bearer /, '').split('.')[1] ?? '';
  return (JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { auth_time: number })
    .auth_time;
}

/** Whether the history goes back from Ajustes to the page before it, and not to Ajustes again. */
async function expectNoSecondSettings(page: Page): Promise<void> {
  await expect(page).toHaveURL(SETTINGS);
  await page.goBack();
  await expect(page).not.toHaveURL(/\/settings/);
  await expect(page.getByRole('heading', { level: 2, name: 'Ajustes' })).toHaveCount(0);
}

test.describe('Borrar la cuenta', () => {
  test('c13 shows what will happen, with the alias, the notice and the two buttons, and the focus on its title', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    await openDeletion(page, account);

    await expect(title(page)).toBeFocused();
    await expect(
      page.getByRole('main').getByText('Antes de seguir, esto es lo que pasará:'),
    ).toBeVisible();
    const effects = page.getByRole('main').getByRole('listitem');
    await expect(effects).toHaveCount(5);
    await expect(effects.nth(3)).toHaveText(
      `Tu alias, @${account.alias}, queda retirado para siempre: nadie podrá usarlo, tampoco tú.`,
    );
    await expect(
      page.getByRole('main').getByRole('status').filter({ hasText: 'Aviso:' }),
    ).toHaveText('Aviso: no se puede deshacer.');
    await expect(page.getByRole('main').getByRole('button', { name: 'Volver' })).toBeVisible();
    await expect(page.getByRole('main').getByRole('button', { name: 'Continuar' })).toBeVisible();
    // G2 draws «Volver» on the screen, not in the header.
    await expect(page.getByRole('banner').getByRole('link', { name: 'Volver' })).toHaveCount(0);
  });

  // D-DELETE, D-DELETERECENT and ADR-0011: the password again, `DELETE /me` with the new token of
  // that check, c1 with «Info:», and nothing left of the account but its retired alias key.
  test('deletes the account with its password: c1 says so, the account and its user are gone, and the alias stays retired', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    const key = await aliasKeyOf(account.alias);
    expect(key).toBeDefined();
    const earlierToken = await idTokenOf(request, account);
    const toMe: Request[] = [];
    page.on('request', (made) => {
      if (made.url() === `${API_URL}/me`) toMe.push(made);
    });
    await openConfirmation(page, account);
    const signInToken = await toMe
      .find((made) => made.method() === 'GET')
      ?.headerValue('authorization');
    // `auth_time` counts whole seconds: once more than a second has passed since signing in, the
    // check of the password gives a token with a later one, which tells the two tokens apart. Only
    // the clock of this machine measures the wait, since the emulator's may be another.
    const signedInAt = authTimeOf(signInToken ?? null);
    const opened = Date.now();
    await expect.poll(() => Date.now() - opened, { intervals: [250] }).toBeGreaterThan(1_100);

    await passwordField(page).fill(account.password);
    const deletion = page.waitForResponse(
      (answer) => answer.url() === `${API_URL}/me` && answer.request().method() === 'DELETE',
    );
    await deleteButton(page).click();

    expect((await deletion).status()).toBe(204);
    await expect(page).toHaveURL(`${WEB_URL}/sign-in`);
    await expect(
      page.getByRole('main').getByRole('status').filter({ hasText: 'Info:' }),
    ).toHaveText('Info: hemos borrado tu cuenta.');
    await expect(
      page.getByRole('banner').getByRole('link', { name: 'Iniciar sesión' }),
    ).toBeVisible();
    // The request went out with the token of the new check, not the one of signing in.
    const sent = toMe.find((made) => made.method() === 'DELETE');
    const deletionToken = (await sent?.headerValue('authorization')) ?? null;
    expect(deletionToken).not.toBe(signInToken);
    expect(authTimeOf(deletionToken)).toBeGreaterThan(signedInAt);

    // The row is gone: a token of before gets 401, and the row has no key to give.
    const me = await request.get(`${API_URL}/me`, {
      headers: { authorization: `Bearer ${earlierToken}` },
    });
    expect(me.status()).toBe(401);
    expect(await aliasKeyOf(account.alias)).toBeUndefined();
    // The user of Identity Platform is gone too.
    expect(await signsInToEmulator(request, account)).toBe(false);
    // The key of the alias stays, retired, so that nobody takes it (ADR-0013).
    expect(await aliasKeyIsKept(key ?? '')).toBe(true);

    // Going back never reopens a screen of the deleted account: there is no session.
    await page.goBack();
    await expect(title(page)).toHaveText('Iniciar sesión');
    await expect(page.getByRole('heading', { name: 'Borrar la cuenta' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Confirma que eres tú' })).toHaveCount(0);
  });

  test('says under the field that the password is not correct, and deletes nothing', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    await openConfirmation(page, account);
    let deleted = false;
    page.on('request', (made) => {
      if (made.method() === 'DELETE') deleted = true;
    });

    await passwordField(page).fill('no es la contraseña de esta cuenta');
    await deleteButton(page).click();

    await expect(shownAlert(page)).toHaveText('Error: la contraseña no es correcta.');
    await expect(passwordField(page)).toBeFocused();
    await expect(passwordField(page)).toHaveAttribute('aria-invalid', 'true');
    await expect(page).toHaveURL(CONFIRMATION);
    expect(deleted).toBe(false);
    expect((await accountOf(request, account)).alias).toBe(account.alias);
  });

  // D-DELETE and D-READMEALIAS: the account of the README gets the same screens, and the API refuses.
  test('tells the account of the README that it cannot be deleted, and keeps it', async ({
    page,
    request,
  }) => {
    const credentials = await readmeCredentials();
    await openConfirmation(page, credentials);

    await passwordField(page).fill(credentials.password);
    await deleteButton(page).click();

    await expect(shownAlert(page)).toHaveText(
      'Error: esta es la cuenta de demostración del README y no se puede borrar.',
    );
    await expect(page).toHaveURL(CONFIRMATION);
    await expect(deleteButton(page)).not.toHaveAttribute('aria-disabled', 'true');
    expect((await accountOf(request, credentials)).alias).toBe('demo');
    expect(await signsInToEmulator(request, credentials)).toBe(true);
  });

  // ADR-0012: c13 and c14 opened from Ajustes go back to its entry of the history, so that «Atrás»
  // from Ajustes lands on the page before it, never on Ajustes again.
  test.describe('the way back', () => {
    test('«Volver» of c13 goes back to Ajustes, and «Atrás» lands before it', async ({
      page,
      request,
    }) => {
      const account = await signUpVerified(request);
      await openDeletion(page, account);

      await page.getByRole('main').getByRole('button', { name: 'Volver' }).click();

      await expect(page.getByRole('heading', { level: 2, name: 'Ajustes' })).toBeVisible();
      await expectNoSecondSettings(page);
    });

    test('«Cancelar» of c14 goes back to Ajustes, with nothing sent, and «Atrás» lands before it', async ({
      page,
      request,
    }) => {
      const account = await signUpVerified(request);
      await openConfirmation(page, account);
      let deleted = false;
      page.on('request', (made) => {
        if (made.method() === 'DELETE') deleted = true;
      });

      await passwordField(page).fill(account.password);
      await page.getByRole('main').getByRole('button', { name: 'Cancelar' }).click();

      await expect(page.getByRole('heading', { level: 2, name: 'Ajustes' })).toBeVisible();
      await expectNoSecondSettings(page);
      expect(deleted).toBe(false);
      expect((await accountOf(request, account)).alias).toBe(account.alias);
    });

    test('«Atrás» from c14 goes to c13, whose «Volver» still goes back to Ajustes', async ({
      page,
      request,
    }) => {
      const account = await signUpVerified(request);
      await openConfirmation(page, account);

      await page.goBack();
      await expect(page).toHaveURL(DELETION);
      await expect(title(page)).toHaveText('Borrar la cuenta');
      await page.getByRole('main').getByRole('button', { name: 'Volver' }).click();

      await expect(page.getByRole('heading', { level: 2, name: 'Ajustes' })).toBeVisible();
      await expectNoSecondSettings(page);
    });

    test('c14 opened by its address goes to c13 first, whose «Volver» opens Ajustes', async ({
      page,
      request,
    }) => {
      const account = await signUpVerified(request);
      await openSettings(page, account);
      const before = await page.evaluate(() => window.history.length);

      await page.goto('/settings/delete-account/confirm');

      await expect(page).toHaveURL(DELETION);
      await expect(title(page)).toHaveText('Borrar la cuenta');
      await page.getByRole('main').getByRole('button', { name: 'Volver' }).click();
      await expect(page).toHaveURL(SETTINGS);
      // ADR-0012: c14 and c13 take only the entry of the typed address, which «Volver» replaces with
      // Ajustes. With Ajustes right before it, as here, two entries of Ajustes follow each other: a
      // known limit, since a page cannot know which entry lies behind it.
      expect(await page.evaluate(() => window.history.length)).toBe(before + 1);
    });
  });
});
