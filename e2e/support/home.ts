import { expect, type Page } from '@playwright/test';

import { API_URL } from './environment';

/** The first page of what anyone published, which the home page asks for (D-EXPLORETABS). */
export const PUBLIC_RECIPES_URL = `${API_URL}/public/recipes`;

/** What the home page says when the API does not answer. */
export const HOME_FAILURE = 'no hemos podido cargar las recetas. Vuelve a intentarlo.';

/**
 * What the home page only has once the API has answered: the heading of its tab or, with nothing
 * published, the one that says so.
 */
export const answeredHome = (page: Page) =>
  page.getByRole('main').getByRole('heading', { level: 2 });

/** Waits until the home page shows an answer of the API. */
export async function expectAnsweredHome(page: Page): Promise<void> {
  await expect(answeredHome(page).first()).toBeVisible();
}
