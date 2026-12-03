import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { HEALTH_URL } from '../support/environment';

// The four themes of G1, reached the way a person reaches them: through the preferences of the
// system, which `public/theme.js` reads. axe leaves `color-contrast-enhanced` (7:1) off by default,
// so it is turned on in the two themes that promise it (`.claude/rules/web.md`).
const THEMES = [
  { name: 'light', colorScheme: 'light', contrast: 'no-preference', enhanced: false },
  { name: 'dark', colorScheme: 'dark', contrast: 'no-preference', enhanced: false },
  { name: 'light 7:1', colorScheme: 'light', contrast: 'more', enhanced: true },
  { name: 'dark 7:1', colorScheme: 'dark', contrast: 'more', enhanced: true },
] as const;

// Each state of the page has its own colors, so each one is checked. The API's answer is held back
// or refused here only to show a state: what those states mean is tested in `api-status.spec.ts`.
const STATES = [
  {
    name: 'checking',
    async reach(page: Page) {
      await page.route(HEALTH_URL, () => {
        // Never answers, so the page stays in this state while axe looks at it.
      });
      await page.goto('/');
      await expect(page.getByRole('status')).toContainText('comprobando');
    },
  },
  {
    name: 'answered',
    async reach(page: Page) {
      await page.goto('/');
      await expect(page.getByRole('status')).toContainText('la API responde');
    },
  },
  {
    name: 'failed',
    async reach(page: Page) {
      await page.route(HEALTH_URL, (route) => route.abort('connectionrefused'));
      await page.goto('/');
      await expect(page.getByRole('alert')).toBeVisible();
    },
  },
  // c1, «Iniciar sesión» (G2 § 15), at rest and in its states c2 and c3. Its behavior is tested in
  // `sign-in.spec.ts`; here, only what each state looks like.
  {
    name: 'signing in, at rest (c1)',
    async reach(page: Page) {
      await page.goto('/sign-in');
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(
        'Iniciar sesión',
      );
    },
  },
  {
    name: 'signing in, with the neutral error (c2)',
    async reach(page: Page) {
      await page.goto('/sign-in');
      await sendSignIn(page);
      await expect(
        page.getByRole('main').getByRole('alert').filter({ hasText: 'no son correctos' }),
      ).toBeVisible();
    },
  },
  {
    name: 'signing in, while it sends (c3)',
    async reach(page: Page) {
      await page.route(/accounts:signInWithPassword/, () => {
        // Never answers, so the screen stays in this state while axe looks at it.
      });
      await page.goto('/sign-in');
      await sendSignIn(page);
      await expect(
        page.getByRole('main').getByRole('status').filter({ hasText: 'iniciando sesión' }),
      ).toBeVisible();
    },
  },
] as const;

/** Sends c1 with an email that has no account in the emulator, so it fails with the neutral error. */
async function sendSignIn(page: Page): Promise<void> {
  const main = page.getByRole('main');
  await main.getByRole('textbox', { name: 'Correo electrónico' }).fill('nadie@example.com');
  await main.getByLabel('Contraseña', { exact: true }).fill('una contraseña de prueba');
  await main.getByRole('button', { name: 'Iniciar sesión' }).click();
}

// No service worker: these tests are about what is on screen, and a worker could take over the
// request that `page.route` holds back. The worker has its own tests.
test.use({ serviceWorkers: 'block' });

for (const theme of THEMES) {
  test.describe(`${theme.name} theme`, () => {
    test.use({ colorScheme: theme.colorScheme, contrast: theme.contrast });

    for (const state of STATES) {
      test(`has no accessibility violations while ${state.name}`, async ({ page }) => {
        await state.reach(page);
        // Proof that the theme was really reached, and axe is not checking light four times.
        const root = page.locator('html');
        await expect(root).toHaveAttribute('data-theme', theme.colorScheme);
        await expect(root).toHaveAttribute('data-contrast', theme.enhanced ? 'more' : 'normal');

        const results = await new AxeBuilder({ page })
          .options({ rules: { 'color-contrast-enhanced': { enabled: theme.enhanced } } })
          .analyze();

        const violations = results.violations.map(({ id, nodes }) => ({
          rule: id,
          nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
        }));
        expect(violations).toEqual([]);
        if (theme.enhanced) {
          // A rule that never ran would also report no violations.
          expect(results.passes.map(({ id }) => id)).toContain('color-contrast-enhanced');
        }
      });
    }
  });
}
