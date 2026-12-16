import { expect, test, type Page } from '@playwright/test';

import { onboardingAnswerOf, signInWith, signUpVerified } from '../support/accounts';
import { WEB_URL } from '../support/environment';

// 17a, «¿Cómo sueles cocinar?», with 17b and s2 (G2 § 4), at `/onboarding` (D-ONBOARDINGROUTE),
// against the API and the Auth emulator of Compose, with accounts made for each test, verified and
// without an answer. Never the account of the README: other tests sign in with it, and its helper
// answers its question. No service worker: these tests are about the screen and the session.
test.use({ serviceWorkers: 'block' });

const QUESTION = '¿Cómo sueles cocinar?';
const DAILY = 'Cocino a diario o de forma profesional';

function title(page: Page) {
  return page.getByRole('main').getByRole('heading', { level: 1 });
}

function continueButton(page: Page) {
  return page.getByRole('main').getByRole('button', { name: 'Continuar' });
}

function unanswered(page: Page) {
  return page
    .getByRole('main')
    .getByRole('alert')
    .filter({ hasText: 'elige una opción para continuar' });
}

/** Signs out from Ajustes, «Perfil» in the header, as a person does (D-AUTHEXTRA). */
async function signOut(page: Page): Promise<void> {
  await page.getByRole('banner').getByRole('link', { name: 'Perfil' }).click();
  await page.getByRole('main').getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(`${WEB_URL}/sign-in`);
}

/** Sets the text size of ACC-1 the way the settings sheet does, through `public/theme.js`. */
async function setTextScale(page: Page, textScale: 2): Promise<void> {
  await page.evaluate((scale) => {
    const preferences = (
      window as {
        cocottaAccessibility?: { save(choices: Record<string, string | number>): unknown };
      }
    ).cocottaAccessibility;
    preferences?.save({ theme: 'system', contrast: 'system', motion: 'system', textScale: scale });
  }, textScale);
  await expect(page.locator('html')).toHaveCSS('font-size', `${String(16 * textScale)}px`);
}

test.describe('The question of onboarding (17a)', () => {
  // G2 § 15, «El recorrido»: c1 → 17a, if the account has no answer; then home (D-ONBOARDINGNEXT).
  test('asks it after signing in, says why it cannot go on, and saves the answer', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    await page.goto('/sign-in');

    await signInWith(page, account);

    await expect(page).toHaveURL(`${WEB_URL}/onboarding`);
    await expect(title(page)).toHaveText(QUESTION);
    await expect(title(page)).toBeFocused();
    await expect(page).toHaveTitle(`${QUESTION} · Cocotta`);
    const group = page.getByRole('main').getByRole('radiogroup', { name: QUESTION });
    await expect(group.getByRole('radio')).toHaveCount(2);
    await expect(group.getByRole('radio', { checked: true })).toHaveCount(0);
    await expect(continueButton(page)).toHaveAttribute('aria-disabled', 'true');

    // 17a: no answer, no step forward, and the error in the footer, with the focus on «Continuar».
    // With Enter, as Playwright never clicks a control with `aria-disabled`: it waits for it.
    await continueButton(page).press('Enter');
    await expect(unanswered(page)).toHaveText('Error: elige una opción para continuar.');
    await expect(continueButton(page)).toBeFocused();
    await expect(page).toHaveURL(`${WEB_URL}/onboarding`);

    // 17b: an option chosen, and «Continuar» active.
    await group.getByRole('radio', { name: DAILY }).click();
    await expect(group.getByRole('radio', { name: DAILY })).toHaveAttribute('aria-checked', 'true');
    await expect(continueButton(page)).not.toHaveAttribute('aria-disabled');
    await expect(unanswered(page)).toHaveCount(0);

    await continueButton(page).click();

    await expect(page).toHaveURL(`${WEB_URL}/`);
    await expect(title(page)).toHaveText('Cocotta');
    expect(await onboardingAnswerOf(request, account)).toBe('diario');

    // With its answer, the next sign-in goes home.
    await signOut(page);
    await signInWith(page, account);
    await expect(page).toHaveURL(`${WEB_URL}/`);
    await expect(title(page)).toHaveText('Cocotta');
  });

  // D-ONBOARDING (UXP-6): leaving the question saves nothing, and it comes again on the next sign-in.
  test('asks it again on the next sign-in when the person left it unanswered', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    await page.goto('/sign-in');
    await signInWith(page, account);
    await expect(page).toHaveURL(`${WEB_URL}/onboarding`);

    await page.getByRole('banner').getByRole('link', { name: 'Cocotta' }).click();
    await expect(page).toHaveURL(`${WEB_URL}/`);
    await signOut(page);
    expect(await onboardingAnswerOf(request, account)).toBeNull();

    await signInWith(page, account);

    await expect(page).toHaveURL(`${WEB_URL}/onboarding`);
    await expect(title(page)).toHaveText(QUESTION);
  });

  // G2 § 4, s2 (E03-3): at 320 pt with the text at 200 %, the page scrolls, and the footer with the
  // error and «Continuar» stays on screen without scrolling, at the top of the page too, where the
  // options would push «Continuar» far below the window without the fixed footer.
  test('keeps its error and «Continuar» on screen at 320 px with the text at 200 % (s2)', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/sign-in');
    await setTextScale(page, 2);
    await signInWith(page, account);
    await expect(title(page)).toHaveText(QUESTION);
    const scrolls = await page.evaluate(
      () => document.documentElement.scrollHeight > window.innerHeight,
    );
    expect(scrolls).toBe(true);

    // With Enter, as Playwright never clicks a control with `aria-disabled`: it waits for it.
    await continueButton(page).press('Enter');

    await expect(unanswered(page)).toBeVisible();
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });
    // From top to bottom within the window. Not from side to side: at 320 px and 200 %, the header of
    // every screen is wider than the window, which is no matter of 17a.
    for (const shown of [unanswered(page), continueButton(page)]) {
      const box = await shown.boundingBox();
      expect(box?.y).toBeGreaterThanOrEqual(0);
      expect((box?.y ?? Infinity) + (box?.height ?? 0)).toBeLessThanOrEqual(640);
    }
    await expect(continueButton(page)).toBeFocused();
  });
});
