import type { PublicRecipeListResponse } from '@cocotta/contracts';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { ProfileContainer } from '../../../src/features/recipes/profile-container';
import { PROFILE_PATH, profileHref, screenOf } from '../../../src/features/recipes/recipe-routes';
import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';
import { settle } from '../../shared/session/fake-identity';

// The public profile of an alias (u1 and u2 of M4, ADR-0018 § 7), for anyone.

const PROFILE = 'GET /public/profiles/marta_cocina';
const RECIPES = 'GET /public/recipes?alias=marta_cocina';
const COLLECTIONS = 'GET /public/profiles/marta_cocina/collections';

const recipe = (id: string): PublicRecipeListResponse['recipes'][number] => ({
  id,
  title: `Receta ${id}`,
  alias: 'marta_cocina',
  totalMinutes: 70,
  difficulty: 'medium',
  photo: null,
  allergens: { status: 'not_declared' },
  unknownIngredients: 0,
});

type Answer = () => Promise<Response>;
const json =
  (body: unknown, status = 200): Answer =>
  () =>
    Promise.resolve(Response.json(body, { status }));
const WELL: Record<string, Answer> = {
  [PROFILE]: json({ alias: 'marta_cocina', avatar: { kind: 'initial' }, recipeCount: 2 }),
  [RECIPES]: json({ recipes: [recipe('1'), recipe('2')], next: null }),
  [COLLECTIONS]: json({ collections: [] }),
};

function open(answers: Record<string, Answer>, path = '/@marta_cocina') {
  const requests: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((request: Request) => {
      const { pathname, search } = new URL(request.url);
      const key = `${request.method} ${pathname}${search}`;
      requests.push(key);
      const answer = answers[key];
      if (answer === undefined) throw new Error(`No answer for ${key}`);
      return answer();
    }),
  );
  const reportError = vi.fn<ReportHandledError>();
  const client = createApiClient('http://api.test');
  const { hook } = memoryLocation({ path });
  render(
    <AppIntlProvider>
      <Router hook={hook}>
        <ScreenFocus screenOf={screenOf}>
          <Route path={PROFILE_PATH}>
            {({ alias = '', view }) => (
              <ProfileContainer
                alias={alias}
                inCollections={view !== undefined}
                client={client}
                reportError={reportError}
              />
            )}
          </Route>
        </ScreenFocus>
      </Router>
    </AppIntlProvider>,
  );
  return { requests, reportError };
}

const title = async () => (await screen.findByRole('heading', { level: 1 })).textContent;

describe('the public profile of an alias', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  it('shows its alias, how many recipes it published and each of them', async () => {
    open(WELL);

    expect(await title()).toBe('@marta_cocina');
    expect(screen.getByRole('heading', { level: 2, name: 'Recetas (2)' })).toBeDefined();
    expect(await screen.findAllByRole('listitem')).toHaveLength(2);
    // Whose they are is already said.
    expect(screen.getAllByText(/marta_cocina/, { ignore: '[role="status"]' })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Ver más' })).toBeNull();
  });

  it('shows the image that the person chose', async () => {
    const photo = 'https://p.example/marta';
    const avatar = { kind: 'photo', photo };
    open({ ...WELL, [PROFILE]: json({ alias: 'marta_cocina', avatar, recipeCount: 2 }) });

    await title();
    expect(document.querySelector('[aria-hidden="true"] > img')?.getAttribute('src')).toBe(photo);
  });

  it('reads the address of any alias that can exist', async () => {
    const alias = 'ñoquis_de.lucia1';
    const { requests } = open(
      {
        [`GET /public/profiles/${encodeURIComponent(alias)}`]: json({
          alias,
          avatar: { kind: 'initial' },
          recipeCount: 1,
        }),
        [`GET /public/profiles/${encodeURIComponent(alias)}/collections`]: json({
          collections: [],
        }),
        [`GET /public/recipes?alias=${encodeURIComponent(alias)}`]: WELL[RECIPES] as Answer,
      },
      profileHref(alias),
    );
    expect(await title()).toBe(`@${alias}`);
    expect(requests).toHaveLength(3);
  });

  // Some apps encode the «@» of a link that they send.
  it.each(['/%40marta_cocina', '/@marta_cocina/', '/%40marta_cocina/collections/'])(
    'opens at %s too',
    async (path) => {
      open(WELL, path);
      expect(await title()).toBe('@marta_cocina');
    },
  );

  it('brings more on request, with the focus on the first new one', async () => {
    const next = '1798000000000000_6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';
    open({
      ...WELL,
      [RECIPES]: json({ recipes: [recipe('1'), recipe('2')], next }),
      [`${RECIPES}&after=${next}`]: json({ recipes: [recipe('3')], next: null }),
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Ver más' }));

    const added = await screen.findByRole('link', { name: /^Receta 3/ });
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(document.activeElement).toBe(added);
    expect(screen.queryByRole('button', { name: 'Ver más' })).toBeNull();
  });

  it('keeps what it has when more could not come, and tries only that again', async () => {
    const next = '1798000000000000_6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';
    const more = `${RECIPES}&after=${next}`;
    const answers: Record<string, Answer> = {
      ...WELL,
      [RECIPES]: json({ recipes: [recipe('1')], next }),
      [more]: json({}, 500),
    };
    const { requests } = open(answers);
    fireEvent.click(await screen.findByRole('button', { name: 'Ver más' }));
    expect(await screen.findByText(/no hemos podido cargar las recetas/)).toBeDefined();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);

    answers[more] = json({ recipes: [recipe('3')], next: null });
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('link', { name: /^Receta 3/ })).toBeDefined();
    expect(requests.filter((one) => one === RECIPES)).toHaveLength(1);
  });

  it('asks again for its recipes too, when nothing could load', async () => {
    const offline: Answer = () => Promise.reject(new TypeError('Failed to fetch'));
    const answers = { ...WELL, [PROFILE]: offline, [RECIPES]: offline };
    open(answers);
    const again = await screen.findByRole('button', { name: 'Reintentar' });

    Object.assign(answers, WELL);
    fireEvent.click(again);

    expect(await screen.findByRole('link', { name: /^Receta 1/ })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull();
  });

  // D-PROFILETABS
  describe('with public collections', () => {
    const collections = (count: number) =>
      json({
        collections: Array.from({ length: count }, (_, at) => ({
          id: `c${String(at + 1)}`,
          name: `Colección ${String(at + 1)}`,
          recipeCount: at + 1,
          photo: null,
        })),
      });
    const BOTH = { ...WELL, [COLLECTIONS]: collections(5) };
    const ONLY_COLLECTIONS = {
      ...WELL,
      [PROFILE]: json({ alias: 'marta_cocina', avatar: { kind: 'initial' }, recipeCount: 0 }),
      [RECIPES]: json({ recipes: [], next: null }),
      [COLLECTIONS]: collections(1),
    };
    const IN_COLLECTIONS = '/@marta_cocina/collections';
    const tab = (name: string) =>
      within(screen.getByRole('navigation', { name: '@marta_cocina' })).getByRole('link', { name });
    const rows = () =>
      within(screen.getByRole('list', { name: /^Colecciones/ })).getAllByRole('link');

    it('opens on the recipes, and says in the tabs how many there are of each', async () => {
      open(BOTH);

      await title();
      expect(tab('Recetas (2)').getAttribute('aria-current')).toBe('page');
      expect(tab('Colecciones (5)').getAttribute('href')).toBe(IN_COLLECTIONS);
      expect(await screen.findByRole('link', { name: /^Receta 1/ })).toBeDefined();
      expect(screen.queryByRole('link', { name: /^Colección 1/ })).toBeNull();
      expect(document.title).toBe('@marta_cocina · Cocotta');
    });

    it('shows them all in their tab, each one with how many recipes it has', async () => {
      open(BOTH);
      await title();
      const recipes = await screen.findByRole('link', { name: /^Receta 1/ });

      fireEvent.click(tab('Colecciones (5)'));

      expect(rows().map((one) => [one.getAttribute('href'), one.textContent])).toEqual([
        ['/collections/c1', 'Colección 1 1 receta'],
        ['/collections/c2', 'Colección 2 2 recetas'],
        ['/collections/c3', 'Colección 3 3 recetas'],
        ['/collections/c4', 'Colección 4 4 recetas'],
        ['/collections/c5', 'Colección 5 5 recetas'],
      ]);
      expect(recipes.isConnected).toBe(false);
      expect(tab('Colecciones (5)').getAttribute('aria-current')).toBe('page');
      expect(document.title).toBe('Colecciones de @marta_cocina · Cocotta');
    });

    it('takes the focus to what the tab opens, named as it, and not to the alias', async () => {
      open(BOTH);
      await title();

      fireEvent.click(tab('Colecciones (5)'));
      expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Colecciones (5)' }));

      fireEvent.click(tab('Recetas (2)'));
      expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Recetas (2)' }));
    });

    it('keeps the recipes that it had when the person goes from one tab to the other', async () => {
      const { requests } = open(BOTH);
      await screen.findByRole('link', { name: /^Receta 1/ });

      fireEvent.click(tab('Colecciones (5)'));
      fireEvent.click(tab('Recetas (2)'));

      expect(screen.getByRole('link', { name: /^Receta 1/ })).toBeDefined();
      expect(requests).toHaveLength(3);
    });

    it('opens on the collections at their address, without taking the focus', async () => {
      open(BOTH, IN_COLLECTIONS);

      await title();
      expect(rows()).toHaveLength(5);
      expect(document.activeElement).toBe(document.body);
    });

    it('is as it was for whoever comes back from a collection, with the focus on it', async () => {
      open(BOTH, IN_COLLECTIONS);
      await title();
      fireEvent.click(rows()[4] as HTMLElement);
      cleanup();

      open(BOTH, IN_COLLECTIONS);

      await title();
      expect(document.activeElement).toBe(rows()[4]);
    });

    it.each(['/@marta_cocina', IN_COLLECTIONS])(
      'has no tabs at %s for whoever has no collection',
      async (path) => {
        open(WELL, path);

        await title();
        expect(screen.queryByRole('navigation')).toBeNull();
        expect(screen.getByRole('heading', { level: 2, name: 'Recetas (2)' })).toBeDefined();
        expect(screen.queryByText(/Colecciones/)).toBeNull();
        expect(document.title).toBe('@marta_cocina · Cocotta');
      },
    );

    it.each(['/@marta_cocina', IN_COLLECTIONS])(
      'has no tabs at %s for whoever only has collections',
      async (path) => {
        open(ONLY_COLLECTIONS, path);

        await title();
        expect(screen.queryByRole('navigation')).toBeNull();
        expect(screen.getByRole('heading', { level: 2, name: 'Colecciones (1)' })).toBeDefined();
        expect(rows()).toHaveLength(1);
        expect(screen.queryByText(/^Recetas/)).toBeNull();
      },
    );
  });

  // u2: it never was, it was deleted, it changed its alias, or it published nothing.
  it('says that it is not available, without saying why', async () => {
    const { reportError } = open({
      ...WELL,
      [PROFILE]: json({ statusCode: 404, code: 'PROFILE_NOT_FOUND' }, 404),
      [RECIPES]: json({ recipes: [], next: null }),
    });

    expect(await title()).toBe('Perfil no disponible');
    expect(screen.getByText('Esta cuenta no está disponible.')).toBeDefined();
    expect(screen.getByRole('link', { name: 'Ver otras recetas' }).getAttribute('href')).toBe('/');
    // It is said right after the title is there.
    await act(settle);
    expect(screen.getAllByRole('status').map((one) => one.textContent)).toContain(
      'Perfil no disponible',
    );
    expect(reportError).not.toHaveBeenCalled();
  });

  it('says that it could not load, and tries again', async () => {
    const answers = { ...WELL, [PROFILE]: () => Promise.reject(new TypeError()) } as Record<
      string,
      Answer
    >;
    open(answers);
    expect(await screen.findByText(/no hemos podido cargar las recetas/)).toBeDefined();

    answers[PROFILE] = WELL[PROFILE] as Answer;
    const again = screen.getByRole('button', { name: 'Reintentar' });
    again.focus();
    fireEvent.click(again);
    expect(document.activeElement).toBe(again);

    expect(await title()).toBe('@marta_cocina');
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
    // The focus already says it: once is enough.
    await act(settle);
    expect(screen.queryAllByRole('status').map((one) => one.textContent)).not.toContain(
      '@marta_cocina',
    );
  });

  it.each([
    ['the profile', PROFILE],
    ['its recipes', RECIPES],
    ['its collections', COLLECTIONS],
  ])('reports an answer outside the contract of %s, and nothing of it', async (_name, broken) => {
    const { reportError } = open({
      ...WELL,
      [broken]: json({ alias: 7, recipes: 'x', collections: 'x' }),
    });

    expect(await screen.findByText(/no hemos podido cargar las recetas/)).toBeDefined();
    expect(reportError).toHaveBeenCalledExactlyOnceWith(
      new CodedError(CODES.API_CONTRACT_MISMATCH),
    );
  });
});
