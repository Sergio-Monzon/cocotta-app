import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { refuseTheSession, signInWith, uniqueId } from '../support/accounts';
import { API_URL, EMULATOR_SIGN_UP_URL, WEB_URL } from '../support/environment';
import { answeredHome, PUBLIC_RECIPES_URL } from '../support/home';
import { PHOTO } from '../support/recipes';
import { answerReadmeOnboarding, readmeCredentials } from '../support/readme-account';

// The four themes of G1, reached the way a person reaches them: through the preferences of the
// system, which `public/theme.js` reads. axe leaves `color-contrast-enhanced` (7:1) off by default,
// so it is turned on in the two themes that promise it (`.claude/rules/web.md`).
const THEMES = [
  { name: 'light', colorScheme: 'light', contrast: 'no-preference', enhanced: false },
  { name: 'dark', colorScheme: 'dark', contrast: 'no-preference', enhanced: false },
  { name: 'light 7:1', colorScheme: 'light', contrast: 'more', enhanced: true },
  { name: 'dark 7:1', colorScheme: 'dark', contrast: 'more', enhanced: true },
] as const;

/** A photo in the storage of Compose, which `publish` gives. */
const PHOTO_URL = 'http://127.0.0.1:9000/recipe-photos/axe.png';

/** A public recipe, as the API lists it. */
const recipe = (
  id: string,
  title: string,
  unknownIngredients = 0,
  photo: string | null = null,
) => ({
  id,
  title,
  alias: unknownIngredients > 0 ? null : 'marta_cocina',
  totalMinutes: 25,
  difficulty: 'easy',
  photo,
  allergens:
    unknownIngredients > 0
      ? { status: 'not_declared' }
      : { status: 'declared', allergens: ['gluten', 'milk'] },
  unknownIngredients,
});

/** Answers the public lists for the API: what the page shows cannot depend on what is published. */
async function publish(page: Page, recipes: readonly object[], next: string | null = null) {
  await page.route(PHOTO_URL, (route) => route.fulfill({ contentType: 'image/png', body: PHOTO }));
  await page.route(/\/public\/recipes(\?|$)/, (route) =>
    route.fulfill({
      headers: { 'access-control-allow-origin': WEB_URL },
      json: { recipes, next },
    }),
  );
  await page.route(/\/public\/collections(\?|$)/, (route) =>
    route.fulfill({
      headers: { 'access-control-allow-origin': WEB_URL },
      json: {
        collections: [
          {
            id: 'c1',
            name: 'Para el horno',
            alias: 'marta_cocina',
            recipeCount: 5,
            photo: PHOTO_URL,
          },
          {
            id: 'c2',
            name: 'Meriendas de domingo',
            alias: 'dani_fogones',
            recipeCount: 1,
            photo: null,
          },
        ],
        next,
      },
    }),
  );
}

const PUBLISHED = [
  recipe('1', 'Tarta de queso tostada', 0, PHOTO_URL),
  recipe('2', 'Gazpacho de la huerta', 1),
  recipe('3', 'Crema de calabaza asada'),
  recipe('4', 'Pizza casera de beicon'),
  recipe('5', 'Pollo con quinoa y brócoli'),
];

// Each state of the page has its own colors, so each one is checked. The API's answer is held back,
// refused or given here only to show a state: what those states mean is tested in `home.spec.ts`.
const STATES = [
  {
    name: 'bringing the recipes of the home page',
    async reach(page: Page) {
      await page.route(/\/public\/recipes/, () => {
        // Never answers, so the page stays in this state while axe looks at it.
      });
      await page.goto('/');
      await expect(page.getByRole('status')).toContainText('cargando recetas');
    },
  },
  {
    name: 'showing the home page (h1)',
    async reach(page: Page) {
      await publish(page, PUBLISHED);
      await page.goto('/');
      await expect(answeredHome(page)).toHaveText('Recetas');
    },
  },
  {
    name: 'showing the collections of the home page (D-EXPLORETABS)',
    async reach(page: Page) {
      await publish(page, PUBLISHED, 'more');
      await page.goto('/explore/collections');
      await expect(page.getByRole('button', { name: 'Ver más colecciones' })).toBeVisible();
    },
  },
  {
    name: 'showing the home page with nothing published (h3)',
    async reach(page: Page) {
      await publish(page, []);
      await page.goto('/');
      await expect(answeredHome(page)).toHaveText('Todavía no hay recetas');
    },
  },
  {
    name: 'on the home page, with its failure',
    async reach(page: Page) {
      await page.route(/\/public\/recipes/, (route) => route.abort('connectionrefused'));
      await page.goto('/');
      await expect(page.getByRole('alert')).toBeVisible();
    },
  },
  {
    name: 'on the whole of a list',
    async reach(page: Page) {
      await publish(page, PUBLISHED, 'more');
      await page.goto('/explore/quick');
      await expect(page.getByRole('button', { name: 'Ver más' })).toBeVisible();
    },
  },
  {
    name: 'searching, with filters (b4)',
    async reach(page: Page) {
      await page.route(/\/public\/recipes\/search$/, (route) =>
        route.fulfill({
          headers: {
            'access-control-allow-origin': WEB_URL,
            'access-control-allow-headers': 'content-type',
          },
          json: { recipes: PUBLISHED.slice(2), next: null, total: 3 },
        }),
      );
      await page.goto('/search');
      await page.getByRole('button', { name: 'Filtros' }).click();
      await page.getByRole('checkbox', { name: 'gluten' }).click();
      await page.getByRole('button', { name: 'Ver recetas' }).click();
      await expect(
        page.getByRole('button', { name: 'Quitar el filtro: Excluir gluten' }),
      ).toBeVisible();
    },
  },
  {
    name: 'on the profile of an alias (u1)',
    async reach(page: Page) {
      await publish(page, PUBLISHED);
      await page.route(/\/public\/profiles\//, (route) =>
        route.fulfill({
          headers: { 'access-control-allow-origin': WEB_URL },
          json: route.request().url().endsWith('/collections')
            ? {
                collections: [
                  { id: 'oven', name: 'Para el horno', recipeCount: 5, photo: PHOTO_URL },
                ],
              }
            : { alias: 'marta_cocina', avatar: { kind: 'initial' }, recipeCount: 5 },
        }),
      );
      await page.goto('/@marta_cocina');
      await expect(page.getByRole('link', { name: 'Recetas (5)' })).toBeVisible();
      await page.getByRole('link', { name: 'Colecciones (1)' }).click();
      await expect(page.getByRole('link', { name: /Para el horno/ })).toBeVisible();
    },
  },
  {
    name: 'on a public collection of someone else (c11)',
    async reach(page: Page) {
      await publish(page, PUBLISHED);
      await page.route(/\/public\/collections\/oven$/, (route) =>
        route.fulfill({
          headers: { 'access-control-allow-origin': WEB_URL },
          json: {
            id: 'oven',
            name: 'Para el horno',
            alias: 'marta_cocina',
            description: 'Lo que hago los domingos.',
            recipeCount: 1,
          },
        }),
      );
      await page.goto('/collections/oven');
      await expect(page.getByText('Lo que hago los domingos.')).toBeVisible();
    },
  },
  {
    name: 'on a collection that is not available (c12)',
    async reach(page: Page) {
      await page.goto('/collections/6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f');
      await expect(
        page.getByRole('main').getByRole('link', { name: 'Iniciar sesión' }),
      ).toBeVisible();
    },
  },
  {
    name: 'on the profile of an alias that has none (u2)',
    async reach(page: Page) {
      await page.goto('/@nadie_nunca');
      await expect(page.getByRole('heading', { name: 'Perfil no disponible' })).toBeVisible();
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
  // c4, «Crea tu cuenta» (G2 § 15), at rest and in its states c5 and c6. Its behavior is tested in
  // `sign-up.spec.ts`; here, only what each state looks like. The API is held back or answers for it
  // only to show a state, so no invitation is spent.
  {
    name: 'signing up, at rest (c4)',
    async reach(page: Page) {
      await page.goto('/sign-up');
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(
        'Crea tu cuenta',
      );
    },
  },
  {
    name: 'signing up, with an error in each field (c5 and c6)',
    async reach(page: Page) {
      await sendSignUp(page, { code: 'ABC', email: 'nadie@', password: 'corta', alias: 'a' });
      await expect(page.getByRole('main').locator('[aria-invalid="true"]')).toHaveCount(4);
    },
  },
  {
    name: 'signing up, with too many sign-ups at once (c6)',
    async reach(page: Page) {
      await page.route(`${API_URL}/accounts`, (route) =>
        route.request().method() === 'POST'
          ? route.fulfill({
              status: 503,
              headers: { 'access-control-allow-origin': WEB_URL },
              json: { statusCode: 503, code: 'SIGNUP_BUSY' },
            })
          : route.fallback(),
      );
      await sendSignUp(page, SIGN_UP_FIELDS);
      await expect(
        page.getByRole('main').getByRole('alert').filter({ hasText: 'demasiadas altas' }),
      ).toBeVisible();
    },
  },
  {
    name: 'signing up, while it sends (c4)',
    async reach(page: Page) {
      await page.route(`${API_URL}/accounts`, (route) =>
        route.request().method() === 'POST'
          ? undefined // Never answers, so the screen stays in this state while axe looks at it.
          : route.fallback(),
      );
      await sendSignUp(page, SIGN_UP_FIELDS);
      await expect(
        page.getByRole('main').getByRole('status').filter({ hasText: 'creando la cuenta' }),
      ).toBeVisible();
    },
  },
  // c8 and c9 for the password (G2 § 15). Their behavior is tested in `reset-password.spec.ts`;
  // here, only what each state looks like.
  {
    name: 'asking for the link to reset the password, at rest (c8)',
    async reach(page: Page) {
      await page.goto('/reset-password');
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(
        'Restablecer la contraseña',
      );
    },
  },
  {
    name: 'asking for the link to reset the password, sent (c8)',
    async reach(page: Page) {
      await sendResetLink(page, 'nadie@example.com');
      await expect(
        page.getByRole('main').getByRole('status').filter({ hasText: 'si hay una cuenta' }),
      ).toBeVisible();
    },
  },
  {
    name: 'asking for the link to reset the password, with the error of the email (c8)',
    async reach(page: Page) {
      await sendResetLink(page, 'nadie@');
      await expect(
        page.getByRole('main').getByRole('alert').filter({ hasText: 'escribe el correo' }),
      ).toBeVisible();
    },
  },
  {
    name: 'checking the link of an email (c9)',
    async reach(page: Page) {
      await page.route(/accounts:resetPassword/, () => {
        // Never answers, so the screen stays in this state while axe looks at it.
      });
      await page.goto('/auth/action?mode=resetPassword&oobCode=axe-code');
      await expect(
        page.getByRole('main').getByRole('status').filter({ hasText: 'comprobando el enlace' }),
      ).toBeVisible();
    },
  },
  {
    name: 'with a link of an email that no longer serves (c9)',
    async reach(page: Page) {
      // The emulator never issued this code.
      await page.goto('/auth/action?mode=resetPassword&oobCode=axe-code');
      await expect(
        page.getByRole('main').getByRole('alert').filter({ hasText: 'ya no sirve' }),
      ).toBeVisible();
    },
  },
  {
    name: 'choosing a new password, with the error of the field (c9)',
    async reach(page: Page) {
      await reachNewPassword(page);
      const main = page.getByRole('main');
      await main.getByLabel('Contraseña nueva', { exact: true }).fill('corta');
      await main.getByRole('button', { name: 'Guardar la contraseña' }).click();
      await expect(main.getByRole('alert').filter({ hasText: 'al menos 15' })).toBeVisible();
    },
  },
  {
    name: 'with the new password saved (c9)',
    async reach(page: Page) {
      await reachNewPassword(page);
      const main = page.getByRole('main');
      await main.getByLabel('Contraseña nueva', { exact: true }).fill('una frase larga y nueva');
      await main.getByRole('button', { name: 'Guardar la contraseña' }).click();
      await expect(
        main.getByRole('status').filter({ hasText: 'ya tienes una contraseña nueva' }),
      ).toBeVisible();
    },
  },
  // c9 with a link to verify the email (G2 § 15). Its behavior is tested in `verify-email.spec.ts`;
  // here, only what each state looks like. Its error state is the one of the password, above.
  {
    name: 'checking the link to verify the email (c9)',
    async reach(page: Page) {
      await page.route(/accounts:update/, () => {
        // Never answers, so the screen stays in this state while axe looks at it.
      });
      await page.goto('/auth/action?mode=verifyEmail&oobCode=axe-code');
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(
        'Verificar el correo',
      );
      await expect(
        page.getByRole('main').getByRole('status').filter({ hasText: 'comprobando el enlace' }),
      ).toBeVisible();
    },
  },
  {
    name: 'with the email verified from its link (c9)',
    async reach(page: Page) {
      // Identity Platform accepts the code here, as it does the code of an account, only to show
      // the state: the real link is tested in `verify-email.spec.ts`.
      await page.route(/accounts:update/, (route) =>
        route.fulfill({
          headers: { 'access-control-allow-origin': WEB_URL },
          json: { email: 'axe@example.com', emailVerified: true },
        }),
      );
      await page.goto('/auth/action?mode=verifyEmail&oobCode=axe-code');
      const main = page.getByRole('main');
      await expect(
        main.getByRole('status').filter({ hasText: 'tu correo está verificado' }),
      ).toBeVisible();
      await expect(main.getByRole('button', { name: 'Continuar' })).toBeVisible();
    },
  },
  // c7, c10 and c15 (G2 § 15). Their behavior is tested in `verify-email.spec.ts` and
  // `session.spec.ts`; here, only what each state looks like.
  {
    name: 'asking to verify the email (c7)',
    async reach(page: Page) {
      await reachVerifyEmail(page);
    },
  },
  {
    name: 'asking to verify the email, not verified yet (c7)',
    async reach(page: Page) {
      await reachVerifyEmail(page);
      await page.getByRole('main').getByRole('button', { name: 'Ya lo verifiqué' }).click();
      await expect(
        page.getByRole('main').getByRole('status').filter({ hasText: 'todavía no vemos' }),
      ).toBeVisible();
    },
  },
  {
    name: 'in Ajustes (c10)',
    async reach(page: Page) {
      await answerReadmeOnboarding();
      await page.goto('/sign-in');
      await signInWith(page, await readmeCredentials());
      await page.getByRole('link', { name: 'Perfil', exact: true }).click();
      await expect(page.getByRole('heading', { level: 2, name: 'Ajustes' })).toBeVisible();
    },
  },
  // 17a, 17b (G2 § 4). Their behavior is tested in `onboarding.spec.ts`; here, only what each
  // state looks like.
  {
    name: 'asking the question of onboarding (17a)',
    async reach(page: Page) {
      await reachOnboarding(page);
    },
  },
  {
    name: 'asking the question of onboarding, with its error (17a)',
    async reach(page: Page) {
      await reachOnboarding(page);
      // With Enter, as Playwright never clicks a control with `aria-disabled`: it waits for it.
      await page.getByRole('main').getByRole('button', { name: 'Continuar' }).press('Enter');
      await expect(
        page.getByRole('main').getByRole('alert').filter({ hasText: 'elige una opción' }),
      ).toBeVisible();
    },
  },
  {
    name: 'with an answer to the question of onboarding chosen (17b)',
    async reach(page: Page) {
      await reachOnboarding(page);
      const daily = page
        .getByRole('main')
        .getByRole('radio', { name: 'Cocino a diario o de forma profesional' });
      await daily.click();
      await expect(daily).toHaveAttribute('aria-checked', 'true');
    },
  },
  {
    name: 'with the session expired (c15)',
    async reach(page: Page) {
      // The public recipes, asked with the token on the home page, answer 401.
      await page.route(PUBLIC_RECIPES_URL, (route) =>
        route.request().headers().authorization === undefined
          ? route.continue()
          : refuseTheSession(route),
      );
      await answerReadmeOnboarding();
      await page.goto('/sign-in');
      await signInWith(page, await readmeCredentials());
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(
        'Tu sesión ha caducado',
      );
    },
  },
  // c13 and c14, the two steps of deleting the account (G2 § 15), with the account of the README,
  // which only reads here: its deletion is tested in `delete-account.spec.ts`.
  {
    name: 'showing what deleting the account does (c13)',
    async reach(page: Page) {
      await reachDeletion(page);
    },
  },
  {
    name: 'asking for the password to delete the account (c14)',
    async reach(page: Page) {
      await reachDeletion(page);
      await page.getByRole('main').getByRole('button', { name: 'Continuar' }).click();
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(
        'Confirma que eres tú',
      );
    },
  },
  // The recipes (G2 § 16). Their behavior is tested in `recipes.spec.ts`; here, only what each screen
  // looks like inside the page.
  {
    name: 'in «Mis recetas» (rc1)',
    async reach(page: Page) {
      await reachRecipes(page, '/recipes');
      await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(2);
    },
  },
  {
    name: 'on the page of a recipe (rc4)',
    async reach(page: Page) {
      await reachRecipes(page, `/recipes/${RECIPE.id}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(RECIPE.title);
    },
  },
  {
    name: 'on a step of a recipe (u1 of M5)',
    async reach(page: Page) {
      await reachRecipes(page, `/recipes/${RECIPE.id}/cook`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Paso 1 de/);
    },
  },
  {
    name: 'at the end of a recipe (u2 of M5)',
    async reach(page: Page) {
      await reachRecipes(page, `/recipes/${RECIPE.id}/cook/done`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Has terminado');
    },
  },
  {
    name: 'in the form of a recipe, with what is missing (rc7 to rc9)',
    async reach(page: Page) {
      await reachRecipes(page, '/recipes/new');
      await page.getByRole('button', { name: 'Revisar y publicar' }).click();
      await expect(page.getByLabel('Título')).toBeFocused();
    },
  },
  {
    name: 'in the review of a recipe, with the box missing (D-PUBLISHFLOW)',
    async reach(page: Page) {
      await reachRecipes(page, `/recipes/${RECIPE.id}/review`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Revisar la receta');
      await page.getByRole('button', { name: 'Publicar receta' }).click();
      await expect(page.getByRole('checkbox')).toBeFocused();
    },
  },
  // The collections (c1 to c9 of M4), whose behavior is tested in `collections.spec.ts`.
  {
    name: 'in «Tu recetario» (c1)',
    async reach(page: Page) {
      await reachRecipes(page, '/cookbook');
      await expect(page.getByRole('link', { name: /Cenas rápidas/ })).toBeVisible();
    },
  },
  {
    name: 'in a collection (c7)',
    async reach(page: Page) {
      await reachRecipes(page, '/collections/dinners');
      await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(2);
    },
  },
  {
    name: 'changing a collection (c8)',
    async reach(page: Page) {
      await reachRecipes(page, '/collections/dinners/edit');
      await expect(page.getByLabel('Nombre')).toHaveValue('Cenas rápidas');
    },
  },
  {
    name: 'choosing the recipe that represents a collection (T7i)',
    async reach(page: Page) {
      await reachRecipes(page, '/collections/dinners/edit');
      await page.getByRole('radio', { name: 'Pública' }).check();
      await page.getByRole('button', { name: 'Cambiar la foto' }).click();
      await expect(page.getByRole('dialog').getByRole('listitem')).toHaveCount(2);
      await atRest(page);
    },
  },
  {
    name: 'choosing the collections of a recipe (c5)',
    async reach(page: Page) {
      await reachRecipes(page, `/recipes/${RECIPE.id}`);
      await page.getByRole('button', { name: 'Guardada en 1 colección' }).click();
      await expect(page.getByRole('dialog').getByRole('checkbox')).toHaveCount(1);
      await atRest(page);
    },
  },
  {
    name: 'looking for an ingredient (rc10)',
    async reach(page: Page) {
      await reachRecipes(page, '/recipes/new');
      await page.getByRole('button', { name: 'Añadir un ingrediente' }).click();
      const field = page.getByRole('dialog').getByRole('combobox');
      await field.fill('manteca');
      await expect(page.getByRole('option')).toHaveCount(3);
      await field.press('ArrowDown');
      await atRest(page);
    },
  },
  {
    name: 'how much of an ingredient (rc11)',
    async reach(page: Page) {
      await reachRecipes(page, '/recipes/new');
      await page.getByRole('button', { name: 'Añadir un ingrediente' }).click();
      await page.getByRole('dialog').getByRole('combobox').fill('manteca');
      await page.getByRole('option').first().click();
      await expect(page.getByText('¿Lleva otro alimento? Cambia el ingrediente.')).toBeVisible();
      await atRest(page);
    },
  },
] as const;

/** The sheet moves in, and axe measures the contrast once it rests. */
async function atRest(page: Page): Promise<void> {
  await page
    .getByRole('dialog')
    .evaluate((sheet) =>
      Promise.all(sheet.getAnimations({ subtree: true }).map((move) => move.finished)),
    );
}

/** A recipe as the API gives it, made up, with a declared allergen and an ingredient to look at. */
const RECIPE = {
  id: '6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f',
  title: 'Croquetas de jamón',
  steps: ['Derrite la mantequilla.'],
  servings: 6,
  activeMinutes: 75,
  totalMinutes: 270,
  difficulty: 'hard',
  photoAlt: '',
  ingredients: [
    {
      name: 'leche',
      quantity: 1,
      unit: 'l',
      note: 'Entera',
      linked: true,
      contains: ['milk'],
      mayContain: [],
      addedAllergens: [],
    },
  ],
  allergens: { status: 'declared', allergens: ['milk'] },
  photo: null,
  published: false,
};

/**
 * Opens `path` with the account of the README, and an API that answers with made up recipes, only to
 * show the state: the real ones are tested in `recipes.spec.ts`.
 */
async function reachRecipes(page: Page, path: string): Promise<void> {
  const { id, title, totalMinutes, difficulty } = RECIPE;
  const row = { id, title, totalMinutes, difficulty, hasSteps: true, photo: null, published: true };
  const dinners = { id: 'dinners', name: 'Cenas rápidas', public: false, recipeCount: 2 };
  const found = { matchedName: null, contains: [], mayContain: [] };
  const answers: Record<string, object> = {
    '/recipes': {
      recipes: [row, { ...row, id: 'other', hasSteps: false, published: false }],
      next: null,
      total: 2,
    },
    [`/recipes/${id}`]: RECIPE,
    [`/recipes/${id}/collections`]: { collections: [{ ...dinners, hasRecipe: true }] },
    [`/recipes/${id}/marks`]: { day: null },
    '/collections': { collections: [dinners] },
    '/collections/dinners': {
      ...dinners,
      description: 'Para los martes.',
      recipes: [
        {
          id,
          recipe: {
            ...{ title, totalMinutes, difficulty },
            alias: 'marta_cocina',
            photo: null,
            allergens: RECIPE.allergens,
            unknownIngredients: 1,
            own: true,
            published: false,
          },
        },
        { id: 'gone', recipe: null },
      ],
      next: null,
    },
    '/collections/dinners/covers': {
      covers: [
        { id, title, alias: 'marta_cocina', photo: `${WEB_URL}/favicon.ico` },
        { id: 'other', title: 'Pisto', alias: null, photo: `${WEB_URL}/favicon.ico` },
      ],
      next: null,
    },
    '/ingredients': {
      ingredients: [
        { ...found, name: 'Manteca de cerdo' },
        { ...found, name: 'Mantequilla', matchedName: 'Manteca dulce' },
      ],
    },
  };
  await page.route(
    (url) => url.origin === API_URL && Object.hasOwn(answers, url.pathname),
    (route) =>
      route.request().method() === 'OPTIONS'
        ? route.continue()
        : route.fulfill({
            headers: { 'access-control-allow-origin': WEB_URL },
            json: answers[new URL(route.request().url()).pathname],
          }),
  );
  await answerReadmeOnboarding();
  await page.goto('/sign-in');
  await signInWith(page, await readmeCredentials());
  await expect(page).not.toHaveURL(`${WEB_URL}/sign-in`);
  await page.goto(path);
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
}

/** Reaches c13 with the account of the README: Ajustes from «Perfil», and «Borrar la cuenta». */
async function reachDeletion(page: Page): Promise<void> {
  await page.goto('/sign-in');
  await signInWith(page, await readmeCredentials());
  await expect(page).not.toHaveURL(`${WEB_URL}/sign-in`);
  await page.getByRole('link', { name: 'Perfil', exact: true }).click();
  await page.getByRole('main').getByRole('link', { name: 'Borrar la cuenta' }).click();
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(6);
}

/** The account that `GET /me` gives here to a user of the emulator: its email is not verified. */
const UNVERIFIED_ACCOUNT = {
  alias: 'axe',
  emailVerified: false,
  timeZone: 'Europe/Madrid',
  pendingTimeZone: null,
  onboardingAnswer: null,
  // Any date: the contract asks for one, and c7 never shows it. Fixed, so the answer is the same.
  aliasChange: { allowed: false, firstAllowedOn: '2027-01-04' },
  accessibility: null,
  avatar: { kind: 'initial' },
};

/**
 * Reaches c7 with a user made in the emulator alone, whose email is not verified, and an API that
 * answers `GET /me` with an account for it, only to show the state: the real sign-up is tested in
 * `verify-email.spec.ts`, and this needs no invitation for each theme.
 */
async function reachVerifyEmail(page: Page): Promise<void> {
  const credentials = {
    email: `axe-${uniqueId()}@example.com`,
    password: 'una frase larga para revisar los temas',
  };
  const created = await page.request.post(EMULATOR_SIGN_UP_URL, {
    data: { ...credentials, returnSecureToken: true },
  });
  expect(created.ok()).toBe(true);
  await page.route(`${API_URL}/me`, (route) =>
    route.fulfill({
      headers: { 'access-control-allow-origin': WEB_URL },
      json: UNVERIFIED_ACCOUNT,
    }),
  );
  await page.goto('/sign-in');
  await signInWith(page, credentials);
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(
    'Revisa tu correo',
  );
}

/**
 * Reaches 17a with the account of the README, whose email is verified, and an API that answers
 * `GET /me` with an account without an answer, only to show the state: the real question is tested
 * in `onboarding.spec.ts`, and this needs no account for each theme.
 */
async function reachOnboarding(page: Page): Promise<void> {
  await page.route(`${API_URL}/me`, (route) =>
    route.fulfill({
      headers: { 'access-control-allow-origin': WEB_URL },
      json: { ...UNVERIFIED_ACCOUNT, alias: 'demo', emailVerified: true },
    }),
  );
  await page.goto('/sign-in');
  await signInWith(page, await readmeCredentials());
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(
    '¿Cómo sueles cocinar?',
  );
}

/** Sends c8 with `email`, which has no account in the emulator: the same «Info:» as with one. */
async function sendResetLink(page: Page, email: string): Promise<void> {
  await page.goto('/reset-password');
  const main = page.getByRole('main');
  await main.getByRole('textbox', { name: 'Correo electrónico' }).fill(email);
  await main.getByRole('button', { name: 'Enviar el enlace' }).click();
}

/**
 * Reaches the form of c9 with a link whose code Identity Platform accepts here, only to show the
 * state: `accounts:resetPassword` answers, both to check the code and to set the password, as it
 * does for a code of an account. The real link is tested in `reset-password.spec.ts`, and this
 * needs no account for each theme.
 */
async function reachNewPassword(page: Page): Promise<void> {
  await page.route(/accounts:resetPassword/, (route) =>
    route.fulfill({
      headers: { 'access-control-allow-origin': WEB_URL },
      json: { email: 'axe@example.com', requestType: 'PASSWORD_RESET' },
    }),
  );
  await page.goto('/auth/action?mode=resetPassword&oobCode=axe-code');
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(
    'Elige una contraseña nueva',
  );
}

/** Sends c1 with an email that has no account in the emulator, so it fails with the neutral error. */
/** Four fields that keep the rules of the domain, with a code that no invitation has. */
const SIGN_UP_FIELDS = {
  code: '0123-4567-89AB-CDEF-GHJK-MNPQ',
  email: 'nadie@example.com',
  password: 'una frase larga para las pruebas',
  alias: 'nadie_axe',
} as const;

/** Opens c4, writes its four fields and presses «Crear la cuenta». */
async function sendSignUp(
  page: Page,
  fields: { code: string; email: string; password: string; alias: string },
): Promise<void> {
  await page.goto('/sign-up');
  const main = page.getByRole('main');
  await main.getByRole('textbox', { name: 'Código de invitación' }).fill(fields.code);
  await main.getByRole('textbox', { name: 'Correo electrónico' }).fill(fields.email);
  // A hidden password has no role, and «Mostrar la contraseña» also says «contraseña».
  await main.getByLabel('Contraseña', { exact: true }).fill(fields.password);
  await main.getByRole('textbox', { name: 'Alias' }).fill(fields.alias);
  await main.getByRole('button', { name: 'Crear la cuenta' }).click();
}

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
