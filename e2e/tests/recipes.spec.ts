import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

import { signInWith, signUpVerified, type TestAccount } from '../support/accounts';
import { API_URL, EMULATOR_SIGN_IN_URL, WEB_URL } from '../support/environment';

// «Mis recetas», the page of a recipe and deleting it (G2 § 16), against the API, the storage and the
// Auth emulator of Compose, with accounts made for each test.
test.use({ serviceWorkers: 'block' });

/** A PNG of 2 × 2 px, which the API turns into its own copies (ADR-0016). */
const PHOTO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEklEQVQImWM422p/ttWeAUIBAC4iBkV//c8lAAAAAElFTkSuQmCC',
  'base64',
);

/** The recipes of `account` through the API, as the form will save them. */
async function recipesOf(request: APIRequestContext, { email, password }: TestAccount) {
  const signedIn = await request.post(EMULATOR_SIGN_IN_URL, {
    data: { email, password, returnSecureToken: true },
  });
  const { idToken } = (await signedIn.json()) as { idToken: string };
  const headers = { authorization: `Bearer ${idToken}` };
  return {
    async create(changes: object = {}): Promise<string> {
      const response = await request.post(`${API_URL}/recipes`, {
        headers,
        data: {
          title: 'Croquetas de jamón',
          ingredients: [{ name: 'Pan de mi pueblo', quantity: 2, unit: 'unit', note: '' }],
          steps: ['Derrite la mantequilla.', 'Remueve.'],
          servings: 6,
          activeMinutes: 75,
          totalMinutes: 270,
          difficulty: 'hard',
          photoAlt: '',
          addedAllergens: ['milk'],
          ...changes,
        },
      });
      expect(response.status()).toBe(201);
      return ((await response.json()) as { id: string }).id;
    },
    async setPhoto(id: string): Promise<void> {
      const response = await request.put(`${API_URL}/recipes/${id}/photo`, {
        headers: { ...headers, 'content-type': 'image/png' },
        data: PHOTO,
      });
      expect(response.status()).toBe(200);
    },
  };
}

async function signIn(page: Page, account: TestAccount): Promise<void> {
  await page.goto('/sign-in');
  await signInWith(page, account);
  await expect(page).not.toHaveURL(`${WEB_URL}/sign-in`);
}

const title = (page: Page) => page.getByRole('main').getByRole('heading', { level: 1 });

test.describe('the recipes of an account', () => {
  test('opens from home with none, and says that only their author sees them', async ({
    page,
    request,
  }) => {
    await signIn(page, await signUpVerified(request));
    await page.goto('/');

    await page.getByRole('link', { name: 'Mis recetas' }).click();

    await expect(title(page)).toHaveText('Mis recetas');
    await expect(title(page)).toBeFocused();
    await expect(page.getByText('Todavía no has guardado ninguna.')).toBeVisible();
    await expect(page.getByText('Solo tú ves tus recetas.')).toBeVisible();
  });

  // The browser asks the storage for the photo: the security policy and the signed link at once.
  test('shows the list and a recipe with its photo, and deletes it', async ({ page, request }) => {
    const account = await signUpVerified(request);
    const api = await recipesOf(request, account);
    const id = await api.create();
    await api.setPhoto(id);
    await api.create({ title: 'Lentejas de mi abuela', steps: [], addedAllergens: [] });
    await signIn(page, account);
    await page.goto('/recipes');

    const rows = page.getByRole('main').getByRole('listitem');
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toContainText('Lentejas de mi abuela');
    await expect(rows.first()).toContainText('Faltan los pasos');
    await rows.last().getByRole('link').click();

    await expect(page).toHaveURL(`${WEB_URL}/recipes/${id}`);
    await expect(title(page)).toHaveText('Croquetas de jamón');
    const photo = page.getByRole('img', { name: 'Foto de la receta: Croquetas de jamón' });
    await expect
      .poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);
    await expect(page.getByText('Contiene: leche')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Ingredientes' })).toContainText(
      '2 unidades de Pan de mi pueblo',
    );

    await page.getByRole('button', { name: 'Borrar la receta' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog.getByRole('button', { name: 'Conservarla' })).toBeFocused();
    await dialog.getByRole('button', { name: 'Borrar la receta' }).click();

    await expect(page.getByText('hemos borrado «Croquetas de jamón».')).toBeVisible();
    await expect(page).toHaveURL(`${WEB_URL}/recipes`);
    await expect(rows).toHaveCount(1);
    await page.goto(`/recipes/${id}`);
    await expect(title(page)).toHaveText('No encontramos esta receta');
  });

  // UXP-1: not even with its address.
  test('says nothing about the recipe of someone else', async ({ page, request }) => {
    const owner = await recipesOf(request, await signUpVerified(request));
    const id = await owner.create();
    await signIn(page, await signUpVerified(request));

    await page.goto(`/recipes/${id}`);

    await expect(title(page)).toHaveText('No encontramos esta receta');
    await expect(page.getByText('Croquetas')).toHaveCount(0);
  });
});
