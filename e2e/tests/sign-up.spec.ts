import { expect, test, type Page } from '@playwright/test';

import {
  newInvitationCode,
  signUpUnverified,
  uniqueId,
  verifyEmailInEmulator,
} from '../support/accounts';
import { API_URL, WEB_URL } from '../support/environment';

// c4, «Crea tu cuenta», and its errors c5 and c6 (G2 § 15), against the API and the Auth emulator of
// Compose: c4 → the API creates the account → the web signs in with that email and that password and
// asks Identity Platform for the verification email → c7 (G2 § 15, «El recorrido»). Each test makes
// its own invitation and its own email and alias, with `example.com`. No service worker: these tests
// are about the screen and the session, and the worker has its own.
test.use({ serviceWorkers: 'block' });

const PASSWORD = 'una frase larga para las pruebas';

function field(page: Page, name: string) {
  return page.getByRole('main').getByRole('textbox', { name, exact: true });
}

/** A hidden password has no role, and «Mostrar la contraseña» also says «contraseña». */
function passwordField(page: Page) {
  return page.getByRole('main').getByLabel('Contraseña', { exact: true });
}

function createButton(page: Page) {
  return page.getByRole('main').getByRole('button', { name: 'Crear la cuenta' });
}

/** The error that the screen shows with `text`, among its live regions. */
function error(page: Page, text: string) {
  return page.getByRole('main').getByRole('alert').filter({ hasText: text });
}

/** Writes the four fields of c4 as a person does. */
async function fill(
  page: Page,
  { code, email, alias }: { code: string; email: string; alias: string },
): Promise<void> {
  await field(page, 'Código de invitación').fill(code);
  await field(page, 'Correo electrónico').fill(email);
  await passwordField(page).fill(PASSWORD);
  await field(page, 'Alias').fill(alias);
}

test.describe('Signing up with an invitation (c4)', () => {
  test('creates the account, signs it in, sends the first email and opens c7', async ({
    page,
    request,
  }) => {
    const id = uniqueId();
    const email = `e2e-${id}@example.com`;
    const alias = `e2e_${id}`;
    await page.goto('/sign-in');
    await page
      .getByRole('main')
      .getByRole('link', { name: /Crea tu cuenta/ })
      .click();
    await expect(page).toHaveURL(`${WEB_URL}/sign-up`);
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(
      'Crea tu cuenta',
    );

    await fill(page, { code: await newInvitationCode(), email, alias });
    await createButton(page).click();

    // c7, in the place of c4 in the history: «Atrás» does not go back to the form.
    await expect(page).toHaveURL(`${WEB_URL}/verify-email`);
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(
      'Revisa tu correo',
    );
    await expect(page.getByRole('main').getByText(email)).toBeVisible();

    // c7 sends nothing when it opens, so the link can only come from the email that c4 asked for.
    // The new account has not answered the question of onboarding, so c7 leads to 17a (T11.4).
    await verifyEmailInEmulator(request, email);
    await page.getByRole('main').getByRole('button', { name: 'Ya lo verifiqué' }).click();
    await expect(page).toHaveURL(`${WEB_URL}/onboarding`);
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(
      '¿Cómo sueles cocinar?',
    );
  });

  // D-SIGNUPAFTER201 (PO, 7/12/2026): once the account exists, its code is spent, so c4 never sends
  // it again. If signing in fails then, c1 opens with the email written, and leads on to c7.
  test('opens c1 with the email when signing in fails after creating the account', async ({
    page,
  }) => {
    const id = uniqueId();
    const email = `e2e-${id}@example.com`;
    await page.route(/accounts:signInWithPassword/, (route) => route.abort('connectionrefused'));
    await page.goto('/sign-up');
    await fill(page, { code: await newInvitationCode(), email, alias: `e2e_${id}` });

    await createButton(page).click();

    await expect(page).toHaveURL(`${WEB_URL}/sign-in`);
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { level: 1 })).toHaveText('Iniciar sesión');
    await expect(field(page, 'Correo electrónico')).toHaveValue(email);
    expect(page.url()).not.toContain('e2e-');
    await expect.poll(() => page.evaluate(() => window.history.state as unknown)).toBeNull();

    await page.unroute(/accounts:signInWithPassword/);
    await passwordField(page).fill(PASSWORD);
    await main.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page).toHaveURL(`${WEB_URL}/verify-email`);
  });

  // D-SIGNUPLOSTRESPONSE (PO, 7/12/2026): the API creates the account, and its answer is lost on the
  // way back. The next send gets «code used», and c4 signs in with what is written: it was theirs.
  test('recovers an account whose answer was lost, on the next send', async ({ page }) => {
    const id = uniqueId();
    const email = `e2e-${id}@example.com`;
    let created = 0;
    await page.route(`${API_URL}/accounts`, async (route) => {
      if (route.request().method() !== 'POST' || created > 0) return route.fallback();
      // The request reaches the API, which creates the account, and its answer never arrives.
      const answer = await route.fetch();
      created = answer.status();
      return route.abort('connectionreset');
    });
    await page.goto('/sign-up');
    await fill(page, { code: await newInvitationCode(), email, alias: `e2e_${id}` });

    await createButton(page).click();
    await expect(error(page, 'sin conexión')).toBeVisible();
    expect(created).toBe(201);

    const refused = page.waitForResponse(
      (response) =>
        response.url() === `${API_URL}/accounts` && response.request().method() === 'POST',
    );
    await createButton(page).click();

    expect((await refused).status()).toBe(410);
    await expect(page).toHaveURL(`${WEB_URL}/verify-email`);
    await expect(page.getByRole('main').getByText(email)).toBeVisible();
  });

  // D-CODEATTEMPTS: an email that already has an account does not spend the code, but counts; the
  // third one spends it, and c6 says both at once, each in its field.
  test('says both errors at once on the third try with an email that has an account', async ({
    page,
    request,
  }) => {
    const taken = await signUpUnverified(request);
    const code = await newInvitationCode();
    await page.goto('/sign-up');
    await fill(page, { code, email: taken.email, alias: `e2e_${uniqueId()}` });

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      const answered = page.waitForResponse(
        (response) =>
          response.url() === `${API_URL}/accounts` && response.request().method() === 'POST',
      );
      await createButton(page).click();
      expect((await answered).status()).toBe(409);
      // «Crear la cuenta» is active again once c4 shows the answer.
      await expect(createButton(page)).not.toHaveAttribute('aria-disabled', 'true');
      if (attempt < 3) {
        await expect(error(page, 'no podemos crear una cuenta con este correo')).toBeVisible();
        await expect(error(page, 'demasiadas veces')).toHaveCount(0);
      }
    }

    await expect(error(page, 'demasiadas veces')).toHaveText(
      'Error: este código ya no sirve: se ha intentado usar demasiadas veces. Pide otro a quien te invitó.',
    );
    await expect(error(page, 'no podemos crear una cuenta con este correo')).toHaveText(
      'Error: no podemos crear una cuenta con este correo. Si ya tienes una, inicia sesión o restablece la contraseña.',
    );
    await expect(field(page, 'Código de invitación')).toBeFocused();
    await expect(field(page, 'Correo electrónico')).toHaveValue(taken.email);
    await expect(page).toHaveURL(`${WEB_URL}/sign-up`);
  });

  // D-SIGNUPBUSY and D-SIGNUPBUSYTEXT. Two sign-ups that hold Identity Platform cannot be made to
  // wait on purpose here, so the answer of the API is the one it gives to a third sign-up at once.
  test('says that there are too many sign-ups at once, and keeps what was written', async ({
    page,
  }) => {
    await page.route(`${API_URL}/accounts`, (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({
            status: 503,
            headers: { 'access-control-allow-origin': WEB_URL },
            json: { statusCode: 503, code: 'SIGNUP_BUSY' },
          })
        : route.fallback(),
    );
    const written = {
      code: '0123-4567-89AB-CDEF-GHJK-MNPQ',
      email: `e2e-${uniqueId()}@example.com`,
      alias: `e2e_${uniqueId()}`,
    };
    await page.goto('/sign-up');
    await fill(page, written);

    await createButton(page).click();

    await expect(error(page, 'demasiadas altas')).toHaveText(
      'Error: hay demasiadas altas a la vez. Vuelve a intentarlo en unos segundos.',
    );
    await expect(field(page, 'Código de invitación')).toHaveValue(written.code);
    await expect(field(page, 'Correo electrónico')).toHaveValue(written.email);
    await expect(passwordField(page)).toHaveValue(PASSWORD);
    await expect(field(page, 'Alias')).toHaveValue(written.alias);
    await expect(page.getByRole('main').locator('[aria-invalid="true"]')).toHaveCount(0);
  });

  // D-ALIASLOWER and F1 of the verification of T11.1: the alias shows in lowercase also when an input
  // method composes it, which jsdom cannot reproduce. Chromium composes through its DevTools protocol
  // as an input method does: the text is composed first, and then committed.
  test('shows in lowercase an alias typed with capitals, also through an input method', async ({
    page,
  }) => {
    await page.goto('/sign-up');
    const alias = field(page, 'Alias');

    await alias.pressSequentially('Marta_Cocina');
    await expect(alias).toHaveValue('marta_cocina');

    await alias.fill('');
    const devtools = await page.context().newCDPSession(page);
    await devtools.send('Input.imeSetComposition', {
      text: 'MARTA',
      selectionStart: 5,
      selectionEnd: 5,
    });
    await devtools.send('Input.insertText', { text: 'MARTA' });
    await expect(alias).toHaveValue('marta');
  });
});
