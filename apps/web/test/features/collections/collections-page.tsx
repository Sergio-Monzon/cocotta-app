import type { CollectionResponse } from '@cocotta/contracts';
import { render } from '@testing-library/react';
import { vi } from 'vitest';
import { Route, Router, Switch } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { CollectionContainer } from '../../../src/features/collections/collection-container';
import {
  EditCollectionContainer,
  NewCollectionContainer,
} from '../../../src/features/collections/collection-form-container';
import { CookbookContainer } from '../../../src/features/collections/cookbook-container';
import { createApiClient } from '../../../src/shared/api/client';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';

// What the tests of the collections share: their screens at their addresses, and an API that answers what
// each test says.

export type Answer = (request: Request) => Promise<Response>;

export const json =
  (body: unknown, status = 200, headers: Record<string, string> = {}): Answer =>
  () =>
    Promise.resolve(Response.json(body, { status, headers }));
export const done: Answer = () => Promise.resolve(new Response(null, { status: 204 }));
export const refusal = (code: string, status: number, headers?: Record<string, string>) =>
  json({ statusCode: status, code }, status, headers);
export const offline: Answer = () => Promise.reject(new TypeError('Failed to fetch'));

export const DINNERS: CollectionResponse = {
  id: 'dinners',
  name: 'Cenas rápidas',
  description: 'Para los martes.',
  public: false,
  recipeCount: 3,
  recipes: [
    {
      id: 'pollo',
      recipe: {
        title: 'Pollo con quinoa y brócoli',
        alias: 'dani_fogones',
        totalMinutes: 25,
        difficulty: 'easy',
        photo: null,
        allergens: { status: 'declared', allergens: ['gluten', 'soybeans'] },
        unknownIngredients: 0,
        own: false,
        published: true,
      },
    },
    {
      id: 'pizza',
      recipe: {
        title: 'Pizza casera de beicon',
        alias: 'marta_cocina',
        totalMinutes: 50,
        difficulty: 'easy',
        photo: null,
        allergens: { status: 'declared', allergens: ['gluten', 'milk'] },
        unknownIngredients: 1,
        own: true,
        published: false,
      },
    },
    { id: 'gone', recipe: null },
  ],
  next: null,
};

/** Answers each request with what `answers` has for it, and notes it with its body. */
export function api(answers: Record<string, Answer>) {
  const requests: { key: string; body: unknown }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const key = `${request.method} ${new URL(request.url).pathname}${new URL(request.url).search}`;
      const text = await request.clone().text();
      requests.push({ key, body: text === '' ? undefined : (JSON.parse(text) as unknown) });
      const answer = answers[key];
      if (answer === undefined) throw new Error(`No answer for ${key}`);
      return answer(request);
    }),
  );
  return {
    answers,
    client: createApiClient('http://api.test'),
    reportError: vi.fn<ReportHandledError>(),
    /** The bodies that arrived for a method and a path. */
    sent: (key: string) => requests.filter((one) => one.key === key).map(({ body }) => body),
  };
}

/** The screens of the collections of whoever is signed in, from `path`. */
export function openAt(path: string, answers: Record<string, Answer>) {
  const { client, reportError, ...rest } = api({
    // No recipe can represent it, unless the test says so.
    'GET /collections/dinners/covers': json({ covers: [], next: null }),
    ...answers,
  });
  const deps = { client, reportError };
  const location = memoryLocation({ path, record: true });
  render(
    <AppIntlProvider>
      <Router hook={location.hook}>
        <ScreenFocus>
          <Switch>
            <Route path="/cookbook">
              <CookbookContainer {...deps} />
            </Route>
            <Route path="/collections/new">
              <NewCollectionContainer {...deps} />
            </Route>
            <Route path="/collections/:id/edit">
              {({ id }) => <EditCollectionContainer id={id} {...deps} />}
            </Route>
            <Route path="/collections/:id">
              {({ id }) => <CollectionContainer id={id} {...deps} />}
            </Route>
          </Switch>
        </ScreenFocus>
      </Router>
    </AppIntlProvider>,
  );
  return { ...rest, reportError, location };
}
