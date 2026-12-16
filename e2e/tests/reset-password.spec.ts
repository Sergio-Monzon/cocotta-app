import { expect, test, type Page } from '@playwright/test';

import { passwordResetCodeInEmulator, signInWith, signUpUnverified } from '../support/accounts';
import { WEB_URL } from '../support/environment';

// c8 and c9 for the password (G2 § 15, «El recorrido»: «¿Olvidaste tu contraseña?» → c8 → the email
// of Identity Platform → c9 → c1), against the Auth emulator of Compose, with an account made for
// this test by the sign-up of the API. Never the account of the README: other tests sign in with
// its password. No service worker: these tests are about the screens, and the worker has its own.
test.use({ serviceWorkers: 'block' });

/** The neutral confirmation of c8, the same for any address that is well formed (AUTH-2). */
const SENT =
  'Info: si hay una cuenta con ese correo, te llegará un enlace en unos minutos. Si no lo ves, mira en el correo no deseado.';

/** The message of the screen that holds `text`, among its live regions. */
function message(page: Page, text: string) {
  const main = page.getByRole('main');
  return main.getByRole('status').or(main.getByRole('alert')).filter({ hasText: text });
}

function title(page: Page) {
  return page.getByRole('main').getByRole('heading', { level: 1 });
}

test.describe('Resetting the password', () => {
  test('asks for the link from c1, sets a new password from it, and signs in with it', async ({
    page,
    request,
  }) => {
    const account = await signUpUnverified(request);
    const newPassword = 'otra frase distinta para volver';
    const main = page.getByRole('main');

    // c1 → c8, with the email written on c1 (WCAG 3.3.7), never in the address.
    await page.goto('/sign-in');
    await main.getByRole('textbox', { name: 'Correo electrónico' }).fill(account.email);
    await main.getByRole('link', { name: '¿Olvidaste tu contraseña?' }).click();
    await expect(page).toHaveURL(`${WEB_URL}/reset-password`);
    await expect(title(page)).toHaveText('Restablecer la contraseña');
    await expect(title(page)).toBeFocused();
    await expect(page).toHaveTitle('Restablecer la contraseña · Cocotta');
    const field = main.getByRole('textbox', { name: 'Correo electrónico' });
    await expect(field).toHaveValue(account.email);
    expect(await page.evaluate(() => window.history.state as unknown)).toBeNull();

    const sent = page.waitForRequest(/accounts:sendOobCode/);
    await main.getByRole('button', { name: 'Enviar el enlace' }).click();
    await expect(message(page, 'si hay una cuenta')).toHaveText(SENT);
    // The way back that the page of Google offers, to c1 (D-EMAILPAGE).
    expect((await sent).postDataJSON()).toMatchObject({ continueUrl: `${WEB_URL}/sign-in` });

    // AUTH-2: an address without an account gets the same, and the emulator keeps no email for it.
    await field.fill(`nadie-${account.alias}@example.com`);
    await main.getByRole('button', { name: 'Enviar el enlace' }).click();
    await expect(message(page, 'si hay una cuenta')).toHaveText(SENT);

    // The person opens the link of the email, which Identity Platform builds with more parameters
    // than c9 reads.
    const code = await passwordResetCodeInEmulator(request, account.email);
    const link = `/auth/action?mode=resetPassword&oobCode=${encodeURIComponent(code)}&apiKey=fake-api-key&lang=es&continueUrl=${encodeURIComponent('https://evil.example/')}`;
    await page.goto(link);

    // The code never stays in the address bar, and `continueUrl` is never followed.
    await expect(title(page)).toHaveText('Elige una contraseña nueva');
    await expect(page).toHaveURL(`${WEB_URL}/auth/action`);
    expect(page.url()).not.toContain(code);
    await expect(title(page)).toBeFocused();

    // D-PASSWORDWORDS, checked by the web before anything is sent: the email of the link.
    const passwordField = main.getByLabel('Contraseña nueva', { exact: true });
    await passwordField.fill(`mi ${account.email.split('@')[0] ?? ''} para siempre`);
    await main.getByRole('button', { name: 'Guardar la contraseña' }).click();
    await expect(message(page, 'no puede contener')).toBeVisible();
    await expect(passwordField).toBeFocused();

    await passwordField.fill(newPassword);
    await main.getByRole('button', { name: 'Guardar la contraseña' }).click();
    await expect(message(page, 'ya tienes una contraseña nueva')).toHaveText(
      'Hecho: ya tienes una contraseña nueva. Inicia sesión con ella.',
    );
    await expect(page).toHaveURL(`${WEB_URL}/auth/action`);

    // c9 → c1. The old password no longer opens the account; the new one does. The link proved that
    // the person reads that inbox, so Identity Platform marks the email as verified when the reset
    // is confirmed: the account, made unverified, no longer goes to c7. It has not answered the
    // question of onboarding yet, so signing in leads to 17a (T11.4).
    await main.getByRole('link', { name: 'Iniciar sesión' }).click();
    await expect(page).toHaveURL(`${WEB_URL}/sign-in`);
    await signInWith(page, account);
    await expect(message(page, 'no son correctos')).toBeVisible();
    await signInWith(page, { email: account.email, password: newPassword });
    await expect(page).toHaveURL(`${WEB_URL}/onboarding`);
    await expect(title(page)).toHaveText('¿Cómo sueles cocinar?');

    // The same link again, used now and with a session open: the error state, which leads to c8.
    await page.goto(link);
    await expect(page).toHaveURL(`${WEB_URL}/auth/action`);
    await expect(title(page)).toHaveText('El enlace del correo');
    await expect(message(page, 'ya no sirve')).toHaveText(
      'Error: este enlace ya no sirve: puede que se haya usado o que haya caducado.',
    );
    await expect(main.getByRole('link', { name: 'Pedir otro enlace' })).toHaveAttribute(
      'href',
      '/reset-password',
    );
  });

  // WCAG 3.3.7 also for the keyboard: Enter on the focused link makes the click that the screen
  // takes, which a unit test cannot show, because jsdom turns no key into a click.
  test('carries the email written on c1 to c8 when the link is followed with Enter', async ({
    page,
  }) => {
    const main = page.getByRole('main');
    await page.goto('/sign-in');
    await main.getByRole('textbox', { name: 'Correo electrónico' }).fill('demo@example.com');

    await main.getByRole('link', { name: '¿Olvidaste tu contraseña?' }).focus();
    await page.keyboard.press('Enter');

    await expect(page).toHaveURL(`${WEB_URL}/reset-password`);
    await expect(title(page)).toHaveText('Restablecer la contraseña');
    await expect(main.getByRole('textbox', { name: 'Correo electrónico' })).toHaveValue(
      'demo@example.com',
    );
  });

  test('puts an address with no shape of an email in its field, and asks for nothing', async ({
    page,
  }) => {
    let asked = false;
    await page.route(/accounts:sendOobCode/, (route) => {
      asked = true;
      return route.continue();
    });
    await page.goto('/reset-password');
    const main = page.getByRole('main');
    const field = main.getByRole('textbox', { name: 'Correo electrónico' });

    await field.fill('demo@');
    await main.getByRole('button', { name: 'Enviar el enlace' }).click();

    await expect(message(page, 'escribe el correo completo')).toBeVisible();
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(field).toBeFocused();
    expect(asked).toBe(false);
  });
});
