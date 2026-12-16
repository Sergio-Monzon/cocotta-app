import { expect, test, type Page } from '@playwright/test';

import {
  accountOf,
  allowAliasChange,
  onboardingAnswerOf,
  signInWith,
  signUpVerified,
  type TestAccount,
} from '../support/accounts';
import { API_URL, WEB_URL } from '../support/environment';
import { answerReadmeOnboarding, readmeCredentials } from '../support/readme-account';

// Perfil › Ajustes (G2 § 15, c10 and c12), at `/settings`, against the API and the Auth emulator of
// Compose, with accounts made for each test, whose zone is Europe/Madrid. The account of the README
// only shows its «Cambiar el alias». No service worker: these tests are about the screen and the
// session. The browser has the zone of the account, unless a test says otherwise.
test.use({ serviceWorkers: 'block', timezoneId: 'Europe/Madrid' });

const QUESTION = '¿Cómo sueles cocinar?';
const GUSTO = 'Cocino por gusto o de vez en cuando';
const DAILY = 'Cocino a diario o de forma profesional';

/** Signs in on c1 and opens Ajustes with «Perfil» in the header, as a person does. */
async function openSettings(
  page: Page,
  credentials: { email: string; password: string },
): Promise<void> {
  await page.goto('/sign-in');
  await signInWith(page, credentials);
  await expect(page).not.toHaveURL(`${WEB_URL}/sign-in`);
  await page.getByRole('banner').getByRole('link', { name: 'Perfil' }).click();
  await expect(page).toHaveURL(`${WEB_URL}/settings`);
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText('Ajustes');
}

/** The group of options of the question, once the account has arrived. */
function options(page: Page) {
  return page.getByRole('main').getByRole('radiogroup', { name: QUESTION });
}

test.describe('Ajustes', () => {
  // c10: the five sections in the order of G2, the alias with its «@», and its 30 days from sign-up.
  test('shows the alias and its sections in order, with the same zone on the device', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    await openSettings(page, account);

    await expect(page.getByRole('main').getByText(`@${account.alias}`)).toBeVisible();
    await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText([
      'Alias',
      QUESTION,
      'Zona horaria',
      'Accesibilidad',
      'Cuenta',
    ]);
    // D-ALIASFIRST: 30 days from sign-up, so the date, and no link yet.
    await expect(
      page.getByRole('main').getByText('Podrás volver a cambiarlo a partir del'),
    ).toBeVisible();
    await expect(
      page.getByRole('main').getByRole('link', { name: 'Cambiar el alias' }),
    ).toHaveCount(0);
    // A question that has no answer yet has no option chosen.
    await expect(options(page).getByRole('radio')).toHaveCount(2);
    await expect(options(page).getByRole('radio', { checked: true })).toHaveCount(0);
    // The zone of the account, with its identifier and its name, and nothing to offer: the same.
    await expect(page.getByRole('main').getByText(/^Europe\/Madrid \(.+\)$/)).toBeVisible();
    await expect(
      page.getByRole('main').getByRole('button', { name: /^Usar la de este dispositivo/ }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('main').getByRole('button', { name: 'Cerrar sesión' }),
    ).toBeVisible();
  });

  // D-ONBOARDINGAJUSTES: each choice is saved at once, with «Hecho:», and it is the account's.
  test('saves the answer of onboarding at once, and keeps it', async ({ page, request }) => {
    const account = await signUpVerified(request);
    await openSettings(page, account);

    await options(page).getByRole('radio', { name: GUSTO }).click();

    await expect(
      page.getByRole('main').getByRole('status').filter({ hasText: 'hemos guardado tu respuesta' }),
    ).toHaveText('Hecho: hemos guardado tu respuesta.');
    await expect(options(page).getByRole('radio', { name: GUSTO })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(await onboardingAnswerOf(request, account)).toBe('gusto');

    // The other option replaces it, and the next visit shows the saved one chosen.
    await options(page).getByRole('radio', { name: DAILY }).click();
    await expect(options(page).getByRole('radio', { name: DAILY })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect.poll(() => onboardingAnswerOf(request, account)).toBe('diario');
    await page.reload();
    await expect(options(page).getByRole('radio', { name: DAILY })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  test('goes back to the saved option when the answer cannot be saved', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    await openSettings(page, account);
    await options(page).getByRole('radio', { name: GUSTO }).click();
    await expect(options(page).getByRole('radio', { name: GUSTO })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await page.route(`${API_URL}/me`, (route) =>
      route.request().method() === 'PATCH' ? route.abort() : route.continue(),
    );

    await options(page).getByRole('radio', { name: DAILY }).click();

    await expect(
      page.getByRole('main').getByRole('alert').filter({ hasText: 'sin conexión' }),
    ).toBeVisible();
    await expect(options(page).getByRole('radio', { name: GUSTO })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(options(page).getByRole('radio', { name: DAILY })).toHaveAttribute(
      'aria-checked',
      'false',
    );
    expect(await onboardingAnswerOf(request, account)).toBe('gusto');
  });

  // D-ALIASFREQ and D-READMEALIASWEB: «Cambiar el alias» leads to c11 (T12.4) once the 30 days have
  // passed, and the account of the README gets it the same way: its 403 comes when it is saved.
  test('offers «Cambiar el alias», a link to c11, once the alias can change', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    await allowAliasChange(account.alias);
    await openSettings(page, account);

    const link = page.getByRole('main').getByRole('link', { name: 'Cambiar el alias' });
    await expect(link).toHaveAttribute('href', '/settings/alias');
    await expect(page.getByRole('main').getByText('Podrás volver a cambiarlo')).toHaveCount(0);
  });

  test('offers «Cambiar el alias» also to the account of the README', async ({ page }) => {
    await answerReadmeOnboarding();
    await allowAliasChange('demo');
    await openSettings(page, await readmeCredentials());

    await expect(page.getByRole('main').getByText('@demo')).toBeVisible();
    await expect(
      page.getByRole('main').getByRole('link', { name: 'Cambiar el alias' }),
    ).toBeVisible();
  });

  // D-ACCSYNC: the sheet is the header's, so Ajustes opens that one, and the focus goes back to the
  // button that asked, with the keyboard and with a press (D-SHEETFOCUS).
  test('opens the accessibility sheet of the header, and gives the focus back', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    await openSettings(page, account);
    const opener = page
      .getByRole('main')
      .getByRole('button', { name: 'Abrir los ajustes de accesibilidad' });
    const sheet = page.getByRole('dialog', { name: 'Accesibilidad' });
    await expect(
      page
        .getByRole('main')
        .getByText('Se guardan en tu cuenta y te siguen a cada dispositivo', { exact: false }),
    ).toBeVisible();

    await opener.focus();
    await page.keyboard.press('Enter');

    await expect(sheet).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(1);
    // With a session, the note of the sheet says that the choices go to the account (D-ACCSYNC).
    await expect(sheet).toHaveAccessibleDescription(
      'Los cambios se aplican al momento y se guardan en tu cuenta, para cada dispositivo en el que inicies sesión. «Sistema» usa lo que tenga elegido cada dispositivo.',
    );
    await expect(sheet.getByRole('heading', { name: 'Accesibilidad' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(opener).toBeFocused();

    await opener.click();
    await sheet.getByRole('button', { name: 'Cerrar' }).click();
    await expect(sheet).toBeHidden();
    await expect(opener).toBeFocused();

    // The button of the header still opens the same sheet, and gets the focus back.
    const header = page.getByRole('banner').getByRole('button', { name: 'Accesibilidad' });
    await header.click();
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(header).toBeFocused();
  });

  // Signing out is still in Ajustes, after the new sections (D-AUTHEXTRA).
  test('still signs out from «Cuenta»', async ({ page, request }) => {
    const account = await signUpVerified(request);
    await openSettings(page, account);

    await page.getByRole('main').getByRole('button', { name: 'Cerrar sesión' }).click();

    await expect(page).toHaveURL(`${WEB_URL}/sign-in`);
  });

  test('keeps «Cerrar sesión» when the account cannot be read', async ({ page, request }) => {
    const account = await signUpVerified(request);
    await page.goto('/sign-in');
    await signInWith(page, account);
    await expect(page).not.toHaveURL(`${WEB_URL}/sign-in`);
    await page.route(`${API_URL}/me`, (route) =>
      route.request().method() === 'GET' ? route.abort() : route.continue(),
    );

    await page.getByRole('banner').getByRole('link', { name: 'Perfil' }).click();

    await expect(
      page.getByRole('main').getByRole('alert').filter({ hasText: 'sin conexión' }),
    ).toBeVisible();
    await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText(['Cuenta']);
    await expect(
      page.getByRole('main').getByRole('button', { name: 'Cerrar sesión' }),
    ).toBeVisible();
  });

  // c12 (D-TZ, D-TZPICK): the browser has another zone than the account.
  test.describe('with another zone on the device', () => {
    test.use({ timezoneId: 'Atlantic/Canary' });

    test('sends the zone of the device, and shows the change that waits for its day', async ({
      page,
      request,
    }: {
      page: Page;
      request: Parameters<typeof signUpVerified>[0];
    }) => {
      const account: TestAccount = await signUpVerified(request);
      await openSettings(page, account);
      const main = page.getByRole('main');
      await expect(main.getByText(/^Europe\/Madrid \(.+\)$/)).toBeVisible();
      const button = main.getByRole('button', {
        name: /^Usar la de este dispositivo: Atlantic\/Canary \(.+\)$/,
      });
      await expect(button).toBeVisible();

      await button.click();

      const pending = main.getByRole('status').filter({ hasText: 'tu zona horaria será' });
      await expect(pending).toHaveText(
        /^Info: a partir del \d{1,2} de \p{L}+ de \d{4}, tu zona horaria será Atlantic\/Canary \(.+\)\.$/u,
      );
      await expect(button).toHaveCount(0);
      // The account keeps its zone until that day.
      await expect(main.getByText(/^Europe\/Madrid \(.+\)$/)).toBeVisible();
      const saved = await accountOf(request, account);
      expect(saved.timeZone).toBe('Europe/Madrid');
      expect(saved.pendingTimeZone?.timeZone).toBe('Atlantic/Canary');

      // It stays when the page loads again, and nothing is offered: it is the zone of the device.
      await page.reload();
      await expect(pending).toBeVisible();
      await expect(main.getByRole('button', { name: /^Usar la de este dispositivo/ })).toHaveCount(
        0,
      );
    });
  });
});
