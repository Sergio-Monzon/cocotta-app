import { expect, test } from '@playwright/test';

import { signInWith, signUpOnboarded } from '../support/accounts';
import { WEB_URL } from '../support/environment';
import { recipesOf } from '../support/recipes';

// Marking a recipe as cooked from its page (S6 of M5), against the API of Compose, with accounts made for
// each test. The rest of its rules are in the tests of the web and of the API.
test.use({ serviceWorkers: 'block' });

test('marks a recipe of someone else as cooked, after signing in for it', async ({
  page,
  request,
}) => {
  const author = await recipesOf(request, await signUpOnboarded(request));
  const id = await author.create({ title: 'Croquetas que se cocinan' });
  await author.publish(id);
  await page.goto(`/recipes/${id}`);
  await page.getByRole('link', { name: 'Marcar como cocinada' }).click();
  await signInWith(page, await signUpOnboarded(request));
  await expect(page).toHaveURL(`${WEB_URL}/recipes/${id}`);

  await page.getByRole('button', { name: 'Marcar como cocinada' }).click();
  await expect(page.getByRole('paragraph').filter({ hasText: 'Marcada hoy' })).toBeFocused();

  // It is still marked when the person comes back that day.
  await page.reload();
  await expect(page.getByText('Marcada hoy como cocinada')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Marcar como cocinada' })).toHaveCount(0);
  await author.unpublish(id);
});
