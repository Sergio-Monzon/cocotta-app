import { expect, test, type Page } from '@playwright/test';

import {
  signInWith,
  signUpUnverified,
  verificationCodeInEmulator,
  verifyEmailInEmulator,
  type TestAccount,
} from '../support/accounts';
import { API_URL, WEB_URL } from '../support/environment';

// c7, «Revisa tu correo», and c9 with the link of the verification email (G2 § 15), with an account
// made by the sign-up of the API and its email not verified yet (D-INVITE and D-PASSWORD), against
// the Auth emulator of Compose. Never the account of the README: other tests sign in with it. No
// service worker: these tests are about the screens and the session, and the worker has its own.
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
  test('sends the email again, waits for its link, and then asks the question of 17a', async ({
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

    // The account has not answered the question of onboarding yet (D-ONBOARDING, T11.4).
    await expect(page).toHaveURL(`${WEB_URL}/onboarding`);
    await expect(title).toHaveText('¿Cómo sueles cocinar?');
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

/**
 * Signs in on c1 with an account whose email is not verified, which lands on c7, and asks for the
 * verification email with «Reenviar el correo»: until the sign-up of the web (T11), nothing else
 * sends one.
 */
async function askForTheLink(page: Page, account: TestAccount): Promise<void> {
  await page.goto('/sign-in');
  await signInWith(page, account);
  await expect(page).toHaveURL(`${WEB_URL}/verify-email`);
  await button(page, 'Reenviar el correo').click();
  await expect(message(page, 'otro correo')).toBeVisible();
}

/**
 * What the ID token of a request says, from its `Authorization` header: the claims that the API
 * reads. The tokens of the emulator are JWTs like those of Identity Platform. Only read here, from
 * an account made for the test, and never written anywhere.
 */
function claimsOf(authorization: string | undefined): Record<string, unknown> {
  const payload = authorization?.replace(/^Bearer /, '').split('.')[1] ?? '';
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<string, unknown>;
}

// D-EMAILPAGE: in the demo, the link opens the page of Google, which verifies the email without our
// page, and its button comes back to c7. The emulator has no such page with the look of the real one,
// so its link is followed straight against it, and the button is a new load of the address that the
// web sent with the email.
test.describe('Coming back with the email verified outside the page', () => {
  test('leads to 17a with a token that the API accepts, also in the tab left on c7', async ({
    page,
    context,
    request,
  }) => {
    const account = await signUpUnverified(request);
    const sent = page.waitForRequest(/accounts:sendOobCode/);
    await askForTheLink(page, account);
    const { continueUrl } = (await sent).postDataJSON() as { continueUrl: string };
    expect(continueUrl).toBe(`${WEB_URL}/verify-email`);
    await verifyEmailInEmulator(request, account.email);

    const back = await context.newPage();
    await back.goto(continueUrl);

    const question = { name: '¿Cómo sueles cocinar?', level: 1 };
    await expect(back.getByRole('main').getByRole('heading', question)).toBeVisible();
    await expect(back).toHaveURL(`${WEB_URL}/onboarding`);
    // The SDK of the first tab finds the new token in IndexedDB, with nothing pressed there.
    await expect(page.getByRole('main').getByRole('heading', question)).toBeVisible();
    await expect(page).toHaveURL(`${WEB_URL}/onboarding`);

    // Saving the answer needs a verified email: the API refuses the token from before with a 403.
    const saved = back.waitForResponse(
      (response) => response.url() === `${API_URL}/me` && response.request().method() === 'PATCH',
    );
    await back.getByRole('radio', { name: 'Cocino por gusto o de vez en cuando' }).click();
    await button(back, 'Continuar').click();
    expect((await saved).status()).toBe(200);
    await expect(back).toHaveURL(`${WEB_URL}/`);
  });
});

// G2 § 15, «El recorrido»: the link of the verification email opens c9, «Hecho: tu correo está
// verificado.», and «Continuar» leads on. Its code never stays in the address (ADR-0011).
test.describe('Verifying the email from its link (c9)', () => {
  test('verifies it with the session of the account open, which then leaves c7 behind', async ({
    page,
    request,
  }) => {
    const account = await signUpUnverified(request);
    await askForTheLink(page, account);
    // The link of the email, which Identity Platform builds with more parameters than c9 reads.
    const code = await verificationCodeInEmulator(request, account.email);
    const link = `/auth/action?mode=verifyEmail&oobCode=${encodeURIComponent(code)}&apiKey=fake-api-key&lang=es&continueUrl=${encodeURIComponent('https://evil.example/')}`;
    const title = page.getByRole('main').getByRole('heading', { level: 1 });

    await page.goto(link);

    // `UnverifiedEmailGate` lets the account stay on c9, which never follows `continueUrl`.
    await expect(message(page, 'tu correo está verificado')).toHaveText(
      'Hecho: tu correo está verificado.',
    );
    await expect(page).toHaveURL(`${WEB_URL}/auth/action`);
    expect(page.url()).not.toContain(code);
    await expect(title).toHaveText('Verificar el correo');
    await expect(title).toBeFocused();
    await expect(page).toHaveTitle('Verificar el correo · Cocotta');

    // «Continuar» asks the API for the account with the token that the session holds now, which
    // says that the email is verified, and leads to 17a, because the question has no answer yet
    // (T11.4). The home page is open now too, and no longer sends to c7.
    const signed = page.waitForRequest(
      (sent) =>
        sent.url() === `${API_URL}/me` &&
        sent.method() === 'GET' &&
        sent.headers().authorization !== undefined,
    );
    await button(page, 'Continuar').click();
    await expect(page).toHaveURL(`${WEB_URL}/onboarding`);
    await expect(title).toHaveText('¿Cómo sueles cocinar?');
    expect(claimsOf((await signed).headers().authorization).email_verified).toBe(true);
    await page.goto('/');
    await expect(title).toHaveText('Cocotta');
    await expect(page).toHaveURL(`${WEB_URL}/`);

    // The same link again, used now: the error state, with «Pedir otro enlace» to c7.
    await page.goto(link);
    await expect(page).toHaveURL(`${WEB_URL}/auth/action`);
    await expect(title).toHaveText('El enlace del correo');
    await expect(message(page, 'ya no sirve')).toHaveText(
      'Error: este enlace ya no sirve: puede que se haya usado o que haya caducado.',
    );
    await expect(
      page.getByRole('main').getByRole('link', { name: 'Pedir otro enlace' }),
    ).toHaveAttribute('href', '/verify-email');
  });

  test('verifies it with no session in the browser, and «Continuar» leads to c1', async ({
    page,
    request,
  }) => {
    const account = await signUpUnverified(request);
    await askForTheLink(page, account);
    await button(page, 'Cerrar sesión').click();
    await expect(page).toHaveURL(`${WEB_URL}/sign-in`);
    const code = await verificationCodeInEmulator(request, account.email);

    await page.goto(`/auth/action?mode=verifyEmail&oobCode=${encodeURIComponent(code)}`);

    await expect(message(page, 'tu correo está verificado')).toHaveText(
      'Hecho: tu correo está verificado.',
    );
    await expect(page).toHaveURL(`${WEB_URL}/auth/action`);
    await button(page, 'Continuar').click();
    await expect(page).toHaveURL(`${WEB_URL}/sign-in`);

    // The same link again, still signed out: the error state, and «Pedir otro enlace» asks for a
    // session on the way to c7, so RequireSession leads to c1 with the way back (ADR-0011).
    await page.goto(`/auth/action?mode=verifyEmail&oobCode=${encodeURIComponent(code)}`);
    await expect(message(page, 'ya no sirve')).toHaveText(
      'Error: este enlace ya no sirve: puede que se haya usado o que haya caducado.',
    );
    await page.getByRole('main').getByRole('link', { name: 'Pedir otro enlace' }).click();
    await expect(page).toHaveURL(`${WEB_URL}/sign-in?next=%2Fverify-email`);

    // The email is verified: signing in no longer goes to c7, but to 17a, because the question of
    // onboarding has no answer yet (T11.4).
    await page.goto('/sign-in');
    await signInWith(page, account);
    await expect(page).toHaveURL(`${WEB_URL}/onboarding`);
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(
      '¿Cómo sueles cocinar?',
    );
  });
});
