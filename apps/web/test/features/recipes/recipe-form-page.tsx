import type { IngredientSearchResponse, MeResponse, RecipeResponse } from '@cocotta/contracts';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { vi } from 'vitest';
import { Route, Router, Switch, type BaseLocationHook } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import { useBrowserLocation } from 'wouter/use-browser-location';

import { MyRecipesContainer } from '../../../src/features/recipes/my-recipes-container';
import { RecipeContainer } from '../../../src/features/recipes/recipe-container';
import {
  EditRecipeContainer,
  NewRecipeContainer,
} from '../../../src/features/recipes/recipe-form-container';
import {
  EDIT_RECIPE_PATHS,
  NEW_RECIPE_PATHS,
  stepOf,
} from '../../../src/features/recipes/recipe-routes';
import { createApiClient } from '../../../src/shared/api/client';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';

// The form of a recipe at its addresses, with the API that each test gives, and what a person does in
// it. The tests of the form and the ones of its ingredients share it.

export const ID = '6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';

const none = { contains: [], mayContain: [] };
const own = { ...none, addedAllergens: [] };

/** The account signed in, whose unsaved recipes stay in the browser. */
export const ANA = 'ana-uid';

export const LIST: IngredientSearchResponse['ingredients'] = [
  { ...none, name: 'Leche', matchedName: null, contains: ['milk'] },
  { ...none, name: 'Harina de trigo', matchedName: null, contains: ['gluten'] },
  { ...none, name: 'Jamón cocido', matchedName: 'Jamón york', mayContain: ['milk', 'soybeans'] },
];

export const SAVED: RecipeResponse = {
  id: ID,
  title: 'Croquetas',
  steps: ['Uno', 'Dos', 'Tres'],
  servings: 6,
  activeMinutes: 75,
  totalMinutes: 270,
  difficulty: 'hard',
  photoAlt: 'Un plato',
  ingredients: [
    { ...own, name: 'leche', quantity: 1, unit: 'l', note: '', linked: true, contains: ['milk'] },
    { ...own, name: 'pan', quantity: null, unit: null, note: 'duro', linked: false },
  ],
  allergens: { status: 'declared', allergens: ['milk'] },
  photo: null,
  published: false,
};

/** The account, whose alias the review says. */
const ME: MeResponse = {
  alias: 'marta_cocina',
  emailVerified: true,
  timeZone: 'Europe/Madrid',
  pendingTimeZone: null,
  onboardingAnswer: 'diario',
  aliasChange: { allowed: true, firstAllowedOn: '2026-11-01' },
  accessibility: null,
  avatar: { kind: 'initial' },
};

export type Answer = (request: Request) => Promise<Response>;

export const json =
  (body: unknown, status = 200, headers: Record<string, string> = {}): Answer =>
  () =>
    Promise.resolve(Response.json(body, { status, headers }));

const search: Answer = (request) => {
  const text = (new URL(request.url).searchParams.get('q') ?? '').toLowerCase();
  const ingredients = LIST.filter(({ name, matchedName }) =>
    `${name} ${matchedName ?? ''}`.toLowerCase().includes(text),
  );
  return Promise.resolve(Response.json({ ingredients }));
};

/** What a request carries: the recipe as JSON, or the photo as its type and its bytes. */
async function bodyOf(request: Request): Promise<unknown> {
  const type = request.headers.get('content-type');
  if (type === 'application/json') return request.json();
  return type === null ? null : { type, text: await request.text() };
}

/** Opens the form at `path`. Every answer that a test does not give is the one that goes well. */
export function openForm(path: string, answers: Record<string, Answer> = {}, account = ANA) {
  const location = memoryLocation({ path, record: true });
  return { ...openScreens(location.hook, answers, account), location };
}

/**
 * The same, with the history of the browser, for what goes back in it. `path` takes the place of the
 * entry that the test before left, with the `state` that its screen gave it.
 */
export function openInBrowser(
  path: string,
  answers: Record<string, Answer> = {},
  state: object | null = null,
) {
  window.history.pushState(state, '', path);
  return openScreens(useBrowserLocation, answers, ANA);
}

function openScreens(hook: BaseLocationHook, answers: Record<string, Answer>, account: string) {
  const sent: { key: string; body: unknown }[] = [];
  const all: Record<string, Answer> = {
    'GET /ingredients': search,
    'GET /recipes': json({ recipes: [], next: null, total: 0 }),
    [`GET /recipes/${ID}`]: json(SAVED),
    'GET /me': json(ME),
    'POST /recipes': json(SAVED, 201),
    [`PUT /recipes/${ID}`]: json(SAVED),
    ...answers,
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const key = `${request.method} ${new URL(request.url).pathname}`;
      if (request.method !== 'GET') sent.push({ key, body: await bodyOf(request.clone()) });
      const answer = all[key];
      if (answer === undefined) throw new Error(`No answer for ${key}`);
      return answer(request);
    }),
  );
  const client = createApiClient('http://api.test');
  const reportError = vi.fn<ReportHandledError>();
  const accountId = () => account;
  const { unmount } = render(
    <AppIntlProvider>
      <Router hook={hook}>
        <ScreenFocus>
          <Switch>
            <Route path={NEW_RECIPE_PATHS}>
              {({ step }) => (
                <NewRecipeContainer
                  step={stepOf(step)}
                  client={client}
                  reportError={reportError}
                  accountId={accountId}
                />
              )}
            </Route>
            <Route path={EDIT_RECIPE_PATHS}>
              {({ id = '', step }) => (
                <EditRecipeContainer
                  id={id}
                  step={stepOf(step)}
                  client={client}
                  reportError={reportError}
                  accountId={accountId}
                />
              )}
            </Route>
            <Route path="/recipes/:id">
              {({ id }) => (
                <RecipeContainer
                  id={id}
                  client={client}
                  reportError={reportError}
                  accountId={accountId}
                />
              )}
            </Route>
            <Route path="/recipes">
              <MyRecipesContainer client={client} reportError={reportError} accountId={accountId} />
            </Route>
          </Switch>
        </ScreenFocus>
      </Router>
    </AppIntlProvider>,
  );
  return { sent, reportError, unmount };
}

export const button = (name: string | RegExp) => screen.getByRole('button', { name });

export const press = (name: string | RegExp) => {
  fireEvent.click(button(name));
};

export const write = (label: string, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

/** The sheet of the ingredients, while it is open. */
export const sheet = () => screen.getByRole('dialog');

export const inSheet = (name: string) => within(sheet()).getByRole('button', { name });

export const writeInSheet = (label: string, value: string) => {
  fireEvent.change(within(sheet()).getByLabelText(label), { target: { value } });
};

export const lookFor = (text: string) => {
  fireEvent.change(within(sheet()).getByRole('combobox'), { target: { value: text } });
};

/** Looks for `text` in the open sheet and chooses the option whose name starts with `option`. */
export async function choose(text: string, option: RegExp) {
  lookFor(text);
  fireEvent.click(await within(sheet()).findByRole('option', { name: option }));
}

export async function addMilk() {
  press('Añadir un ingrediente');
  await choose('leche', /^Leche/);
  fireEvent.click(inSheet('Añadir'));
}
