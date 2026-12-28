import { expect, test } from '@playwright/test';

import { signInWith, signUpVerified } from '../support/accounts';
import { WEB_URL } from '../support/environment';
import { answerReadmeOnboarding, readmeCredentials } from '../support/readme-account';
import { recipesOf } from '../support/recipes';

// The tab bar, s1, u3 and u4 of M4, against the API of Compose.
test('goes from tab to tab, and signing in comes back to the one that asked for it', async ({
  page,
}) => {
  await answerReadmeOnboarding();
  const bar = page.getByRole('navigation', { name: 'Principal' });
  const tab = (name: string) => bar.getByRole('link', { name, exact: true });
  const title = page.getByRole('main').getByRole('heading', { level: 1 });

  await page.goto('/');
  await expect(tab('Explorar')).toHaveAttribute('aria-current', 'page');
  await tab('Buscar').click();
  await expect(title).toHaveText('Buscar');
  await expect(tab('Buscar')).toHaveAttribute('aria-current', 'page');

  await tab('Recetario').click();
  await expect(title).toHaveText('Tu recetario');
  await page.getByRole('link', { name: 'Iniciar sesión' }).click();
  await expect(bar).toHaveCount(0);
  await signInWith(page, await readmeCredentials());
  await expect(page).toHaveURL(`${WEB_URL}/cookbook`);
  await expect(page.getByRole('link', { name: /^Mis recetas/ })).toBeVisible();
});

test('leads to the public profile once there is one', async ({ page, request }) => {
  const account = await signUpVerified(request);
  const owner = await recipesOf(request, account);
  const id = await owner.create({ title: 'Gazpacho de la barra' });
  await page.goto('/settings');
  await page.getByRole('link', { name: 'Iniciar sesión' }).click();
  await signInWith(page, account);
  // An account that has not answered the question of onboarding does it first.
  await page.getByRole('radio', { name: 'Cocino a diario o de forma profesional' }).click();
  await page.getByRole('main').getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('link', { name: 'Perfil', exact: true }).click();
  await expect(page.getByText('Tendrás perfil público cuando publiques una receta.')).toBeVisible();

  await owner.publish(id);
  await page.reload();
  const profile = page.getByRole('link', { name: 'Ver tu perfil público' });
  await profile.click();
  await expect(page.getByRole('heading', { name: 'Recetas (1)' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Explorar' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.getByRole('button', { name: 'Volver' }).click();
  await expect(profile).toBeVisible();

  await owner.unpublish(id);
});

// WCAG 2.4.11: the bar stays at the foot of the window, over the page, and what has the focus never
// ends up under it. On a very low window it waits at the end.
for (const screen of [
  { width: 360, height: 640, textScale: 1, stays: true },
  { width: 320, height: 568, textScale: 2, stays: true },
  { width: 640, height: 360, textScale: 1, stays: false },
]) {
  test(`covers nothing that has the focus, at ${String(screen.width)} × ${String(screen.height)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: screen.width, height: screen.height });
    await page.goto('/search');
    const bar = page.getByRole('navigation', { name: 'Principal' });
    await expect(page.getByRole('heading', { level: 2 }).first()).toBeAttached();
    await page.evaluate((scale) => {
      document.documentElement.style.fontSize = `${String(scale * 100)}%`;
      if (scale > 1) document.documentElement.dataset.textScale = 'compact';
    }, screen.textScale);
    // WCAG 1.4.10: nothing goes past the side, the header included.
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
    // Something longer than the window, whatever is published.
    await page.evaluate(() => {
      for (let line = 0; line < 30; line += 1) {
        const button = document.createElement('button');
        button.textContent = 'x';
        button.style.display = 'block';
        button.style.minHeight = '44px';
        document.querySelector('main')?.append(button);
      }
    });
    expect(
      await bar.evaluate(
        (nav) => Math.abs(window.innerHeight - nav.getBoundingClientRect().bottom) < 1,
      ),
    ).toBe(screen.stays);
    for (let stop = 0; stop < 36; stop += 1) {
      await page.keyboard.press('Tab');
      const covered = await bar.evaluate((nav) => {
        const focused = document.activeElement as HTMLElement;
        if (nav.contains(focused) || focused === document.body) return 0;
        const box = focused.getBoundingClientRect();
        const foot = nav.getBoundingClientRect().top;
        // A card can be higher than what is free: then its start is in sight.
        const seen = box.height > foot ? box.top + 44 : box.bottom;
        return Math.min(seen, window.innerHeight) - foot;
      });
      expect(covered).toBeLessThanOrEqual(0.5);
    }
  });
}
