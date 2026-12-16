import { expect, test, type Page } from '@playwright/test';

import { API_URL, EMULATOR_SIGN_UP_URL, WEB_URL } from '../support/environment';
import { answerReadmeOnboarding, readmeCredentials } from '../support/readme-account';

// c1, «Iniciar sesión» (G2 § 15), with the web SDK against the Auth emulator of Compose and the API.
// No service worker: these tests are about the screen and the session, and the worker has its own.
test.use({ serviceWorkers: 'block' });

const HOME = `${WEB_URL}/`;
const SIGN_IN = `${WEB_URL}/sign-in`;
const NEUTRAL =
  'Error: el correo o la contraseña no son correctos. Si no recuerdas la contraseña, puedes restablecerla.';

/** The form of c1, inside the main content: the header has its own «Iniciar sesión». */
function signInForm(page: Page) {
  const main = page.getByRole('main');
  return {
    email: main.getByRole('textbox', { name: 'Correo electrónico' }),
    // A hidden password has no role, and «Mostrar la contraseña» also says «contraseña».
    password: main.getByLabel('Contraseña', { exact: true }),
    button: main.getByRole('button', { name: 'Iniciar sesión' }),
  };
}

async function signIn(page: Page, email: string, password: string): Promise<void> {
  const form = signInForm(page);
  await form.email.fill(email);
  await form.password.fill(password);
  await form.button.click();
}

/** The alert of the form of c1 with `text`, among the live regions of its fields. */
function formError(page: Page, text: string) {
  return page.getByRole('main').getByRole('alert').filter({ hasText: text });
}

/**
 * Records the paths of the CORS preflights (`OPTIONS`) that the browser sends to the API. Chromium
 * reports them through DevTools, not as requests of the page, so they are read there (ADR-0002).
 */
async function recordPreflights(page: Page): Promise<string[]> {
  const paths: string[] = [];
  const devTools = await page.context().newCDPSession(page);
  devTools.on('Network.requestWillBeSent', ({ request }) => {
    if (request.method === 'OPTIONS' && request.url.startsWith(API_URL)) {
      paths.push(new URL(request.url).pathname);
    }
  });
  await devTools.send('Network.enable');
  return paths;
}

test.describe('Signing in', () => {
  // The account of the README, which anyone can use: it lands on the home page, signed in.
  test('signs in with the account of the README and lands on the home page', async ({ page }) => {
    await answerReadmeOnboarding();
    const { email, password } = await readmeCredentials();
    const preflights = await recordPreflights(page);
    await page.goto('/sign-in');

    await signIn(page, email, password);

    await expect(page).toHaveURL(HOME);
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText('Cocotta');
    await expect(
      page.getByRole('banner').getByRole('link', { name: 'Iniciar sesión' }),
    ).toHaveCount(0);
    // The home page asks for the status of the API with the token too, so it is preflighted.
    await expect(page.getByRole('status')).toHaveText('Hecho: la API responde: ok.');

    // ADR-0002 and T14: with a session, each request carries `Authorization`, which is no simple
    // header, so the browser asks first. Without `Access-Control-Max-Age` it keeps the answer 5 s.
    // T14 decides the value from these counts and the real round trip to Cloud Run.
    expect(preflights).toContain('/me');
    const counted = JSON.stringify({
      total: preflights.length,
      byPath: Object.fromEntries(
        [...new Set(preflights)].map((path) => [path, preflights.filter((p) => p === path).length]),
      ),
    });
    test
      .info()
      .annotations.push({ type: 'CORS preflights while signing in', description: counted });
    console.log(`CORS preflights while signing in: ${counted}`);
  });

  // G2 § 15, c2 and AUTH-2: the same error whatever was wrong, above the button, with what was
  // written still there and the focus where it was.
  test('shows the neutral error for a wrong password, and keeps what was written', async ({
    page,
  }) => {
    const { email } = await readmeCredentials();
    await page.goto('/sign-in');

    await signIn(page, email, 'una contraseña que no es la suya');

    await expect(formError(page, 'no son correctos')).toHaveText(NEUTRAL);
    await expect(signInForm(page).button).toBeFocused();
    await expect(signInForm(page).email).toHaveValue(email);
    await expect(page).toHaveURL(SIGN_IN);
    await expect(
      page.getByRole('banner').getByRole('link', { name: 'Iniciar sesión' }),
    ).toBeVisible();
  });

  // ADR-0011: a user of Identity Platform with no account here, as the orphan of a sign-up that
  // failed half-way, gets the same error as a wrong password, and stays signed out.
  test('signs out a user of Identity Platform without an account here, with the neutral error', async ({
    page,
    request,
  }) => {
    const email = `orphan-${String(Date.now())}@example.com`;
    const password = 'una frase larga sin cuenta en la API';
    const created = await request.post(EMULATOR_SIGN_UP_URL, {
      data: { email, password, returnSecureToken: true },
    });
    expect(created.ok()).toBe(true);
    await page.goto('/sign-in');

    await signIn(page, email, password);

    await expect(formError(page, 'no son correctos')).toHaveText(NEUTRAL);
    await expect(page).toHaveURL(SIGN_IN);
    await expect(
      page.getByRole('banner').getByRole('link', { name: 'Iniciar sesión' }),
    ).toBeVisible();
  });

  // G2 § 15, «Accesibilidad», and WCAG 2.4.2 and 2.4.3: the focus on the title of the new screen,
  // its name in the tab, and then the first field.
  test('opens from the header with the focus on its title and its name in the tab', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page).toHaveTitle('Cocotta');

    await page.getByRole('banner').getByRole('link', { name: 'Iniciar sesión' }).click();

    await expect(page).toHaveURL(SIGN_IN);
    const title = page.getByRole('main').getByRole('heading', { level: 1 });
    await expect(title).toHaveText('Iniciar sesión');
    await expect(title).toBeFocused();
    await expect(page).toHaveTitle('Iniciar sesión · Cocotta');
    const form = signInForm(page);
    await expect(form.email).toHaveAttribute('autocomplete', 'username');
    await expect(form.password).toHaveAttribute('autocomplete', 'current-password');
    await page.keyboard.press('Tab');
    await expect(form.email).toBeFocused();
  });
});
