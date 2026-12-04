import { expect, test, type Page } from '@playwright/test';

import { signInWith, signUpUnverified, verifyEmailInEmulator } from '../support/accounts';
import { WEB_URL } from '../support/environment';

// c7, «Revisa tu correo» (G2 § 15), with an account made by the sign-up of the API and its email
// not verified yet (D-INVITE and D-PASSWORD), against the Auth emulator of Compose. No service
// worker: these tests are about the screen and the session, and the worker has its own.
test.use({ serviceWorkers: 'block' });

/** The message of c7 that holds `text`, among its live regions. */
function message(page: Page, text: string) {
  const main = page.getByRole('main');
  return main.getByRole('status').or(main.getByRole('alert')).filter({ hasText: text });
}

function button(page: Page, name: string) {
  return page.getByRole('main').getByRole('button', { name });
}

test.describe('Verifying the email', () => {
  test('sends the email again, waits for its link, and then goes home', async ({
    page,
    request,
  }) => {
    const account = await signUpUnverified(request);
    await page.goto('/sign-in');

    await signInWith(page, account);

    await expect(page).toHaveURL(`${WEB_URL}/verify-email`);
    const title = page.getByRole('main').getByRole('heading', { level: 1 });
    await expect(title).toHaveText('Revisa tu correo');
    await expect(title).toBeFocused();
    await expect(page).toHaveTitle('Revisa tu correo · Cocotta');
    await expect(page.getByRole('main').getByText(account.email)).toBeVisible();

    // D-PASSWORD: nothing but c7, not even the public home page, from the header or the address.
    await page.getByRole('banner').getByRole('link', { name: 'Cocotta' }).click();
    await expect(page).toHaveURL(`${WEB_URL}/verify-email`);
    await expect(title).toHaveText('Revisa tu correo');
    await page.goto('/');
    await expect(page).toHaveURL(`${WEB_URL}/verify-email`);
    await expect(title).toHaveText('Revisa tu correo');

    await button(page, 'Reenviar el correo').click();
    await expect(message(page, 'otro correo')).toContainText(
      'Info: te hemos enviado otro correo a',
    );

    await button(page, 'Ya lo verifiqué').click();
    await expect(message(page, 'todavía no vemos')).toContainText(
      'Aviso: todavía no vemos tu correo verificado.',
    );
    await expect(page).toHaveURL(`${WEB_URL}/verify-email`);

    // The person opens the link of the email that «Reenviar el correo» asked for.
    await verifyEmailInEmulator(request, account.email);
    await button(page, 'Ya lo verifiqué').click();

    await expect(page).toHaveURL(`${WEB_URL}/`);
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText('Cocotta');
  });

  test('signs out from c7, its only other way out, and c1 says so', async ({ page, request }) => {
    const account = await signUpUnverified(request);
    await page.goto('/sign-in');
    await signInWith(page, account);
    await expect(page).toHaveURL(`${WEB_URL}/verify-email`);

    await button(page, 'Cerrar sesión').click();

    await expect(page).toHaveURL(`${WEB_URL}/sign-in`);
    await expect(message(page, 'has cerrado la sesión')).toHaveText(
      'Info: has cerrado la sesión en este dispositivo.',
    );
  });
});
