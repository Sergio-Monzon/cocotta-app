import type { PublicRecipeListResponse } from '@cocotta/contracts';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { ExploreContainer } from '../../../src/features/recipes/explore-container';
import { homeBlocks } from '../../../src/features/recipes/home-blocks';
import { HomeContainer } from '../../../src/features/recipes/home-container';
import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession, type SessionIdentity } from '../../../src/shared/session/session';
import { SessionProvider } from '../../../src/shared/session/session-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';
import { fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

// The home page (h1 to h3 of M4, D-HOMEBLOCKS) and the whole list of each of its blocks.

type Recipe = PublicRecipeListResponse['recipes'][number];

const recipe = (id: string, totalMinutes = 60): Recipe => ({
  id,
  title: `Receta ${id}`,
  alias: 'marta_cocina',
  totalMinutes,
  difficulty: 'easy',
  photo: null,
  allergens: { status: 'not_declared' },
  unknownIngredients: 0,
});
const slow = ['a', 'b', 'c', 'd', 'e'].map((id) => recipe(id));
const quick = ['1', '2', '3', '4', '5'].map((id) => recipe(id, 25));

type Answer = () => Promise<Response>;
const json =
  (body: unknown, status = 200): Answer =>
  () =>
    Promise.resolve(Response.json(body, { status }));
const list = (recipes: readonly Recipe[], next: string | null = null) => json({ recipes, next });

const LATEST = 'GET /public/recipes';
const QUICK = 'GET /public/recipes?maxMinutes=30';
const ME = 'GET /me';
const me = (onboardingAnswer: string | null) =>
  json({
    alias: 'marta_cocina',
    emailVerified: true,
    timeZone: 'Europe/Madrid',
    pendingTimeZone: null,
    onboardingAnswer,
    aliasChange: { allowed: true, firstAllowedOn: '2026-12-01' },
    accessibility: null,
  });
const WELL: Record<string, Answer> = {
  [LATEST]: list([...slow, ...quick]),
  [QUICK]: list(quick),
  [ME]: me('diario'),
};

async function open(
  who: 'in' | 'out' | 'unknown',
  answers: Record<string, Answer>,
  path: 'home' | 'latest' | 'quick' = 'home',
) {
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
  const identity = fakeIdentity();
  const session = createSession(() =>
    who === 'unknown'
      ? new Promise<SessionIdentity>(() => undefined)
      : Promise.resolve(identity.auth),
  );
  const client = createApiClient('http://api.test', session);
  const reportError = vi.fn<ReportHandledError>();
  render(
    <AppIntlProvider>
      <SessionProvider session={session}>
        <Router hook={memoryLocation({ path: '/' }).hook}>
          <ScreenFocus>
            {path === 'home' ? (
              <HomeContainer client={client} reportError={reportError} />
            ) : (
              <ExploreContainer list={path} client={client} reportError={reportError} />
            )}
          </ScreenFocus>
        </Router>
      </SessionProvider>
    </AppIntlProvider>,
  );
  await act(settle);
  if (who !== 'unknown') {
    act(() => {
      identity.emit(who === 'in' ? fakeUser() : null);
    });
    await act(settle);
  }
  return { requests, reportError };
}

const blocks = () => screen.getAllByRole('heading', { level: 2 }).map((one) => one.textContent);
const shownIn = (name: string) =>
  within(screen.getByRole('region', { name }))
    .getAllByRole('link', { name: /^Receta/ })
    .map((one) => one.getAttribute('href')?.at(-1));

describe('which recipes each block of the home page shows', () => {
  const ids = (blocks: ReturnType<typeof homeBlocks>) =>
    blocks.map(({ list, recipes, more }) => [list, recipes.map(({ id }) => id).join(''), more]);

  it('takes four for each, and none twice', () => {
    const latest = { recipes: [quick[0], ...slow] as Recipe[], next: null };
    const fast = { recipes: quick, next: null };

    expect(ids(homeBlocks({ latest, quick: fast }, 'latest'))).toEqual([
      ['latest', '1abc', true],
      ['quick', '2345', true],
    ]);
    expect(ids(homeBlocks({ latest, quick: fast }, 'quick'))).toEqual([
      ['quick', '1234', true],
      ['latest', 'abcd', true],
    ]);
  });

  it('leaves out a block with nothing of its own', () => {
    const some = { recipes: quick.slice(0, 2), next: null };
    expect(ids(homeBlocks({ latest: some, quick: some }, 'latest'))).toEqual([
      ['latest', '12', false],
    ]);
  });

  it('offers more when the API has more', () => {
    const some = { recipes: slow.slice(0, 2), next: 'more' };
    expect(ids(homeBlocks({ latest: some, quick: { recipes: [], next: null } }, 'quick'))).toEqual([
      ['latest', 'ab', true],
    ]);
  });
});

describe('the home page', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  it('shows what is new first without a session, and asks for nothing of an account', async () => {
    const { requests } = await open('out', WELL);

    expect(blocks()).toEqual(['Novedades', 'Rápidas']);
    expect(shownIn('Novedades')).toEqual(['a', 'b', 'c', 'd']);
    expect(shownIn('Rápidas')).toEqual(['1', '2', '3', '4']);
    expect(screen.getByText('Listas en 30 minutos o menos.')).toBeDefined();
    expect(requests.sort()).toEqual([LATEST, QUICK]);
    expect(screen.queryByRole('link', { name: 'Mis recetas' })).toBeNull();
  });

  it.each([
    ['diario', ['Rápidas', 'Novedades']],
    ['gusto', ['Novedades', 'Rápidas']],
    [null, ['Novedades', 'Rápidas']],
  ])('orders them by how the person cooks: %s', async (answer, order) => {
    await open('in', { ...WELL, [ME]: me(answer) });

    expect(blocks()).toEqual(order);
    expect(screen.getByRole('link', { name: 'Mis recetas' }).getAttribute('href')).toBe('/recipes');
  });

  it('shows what is new first when it cannot know how the person cooks', async () => {
    await open('in', { ...WELL, [ME]: json({}, 500) });
    expect(blocks()).toEqual(['Novedades', 'Rápidas']);
  });

  it('waits for the session, so that the blocks do not trade places, but not forever', async () => {
    vi.useFakeTimers();
    try {
      const opening = open('unknown', WELL);
      await vi.advanceTimersByTimeAsync(100);
      await opening;
      expect(screen.getByText(/cargando recetas/)).toBeDefined();
      expect(screen.queryByRole('heading', { level: 2 })).toBeNull();

      await act(() => vi.advanceTimersByTimeAsync(3000));

      expect(blocks()).toEqual(['Novedades', 'Rápidas']);
    } finally {
      vi.useRealTimers();
    }
  });

  // The title takes the focus after a change of screen: a new one would lose it when the recipes arrive.
  it('keeps the title, and the focus on it, when the recipes arrive', async () => {
    let answer: (response: Response) => void = () => undefined;
    await open('out', {
      ...WELL,
      [LATEST]: () => new Promise((resolve) => (answer = resolve)),
    });
    const title = screen.getByRole('heading', { level: 1 });
    act(() => {
      title.focus();
    });

    answer(Response.json({ recipes: slow, next: null }));
    await act(settle);

    expect(blocks()).toEqual(['Novedades', 'Rápidas']);
    expect(document.activeElement).toBe(title);
    expect(title.isConnected).toBe(true);
  });

  it('goes to the whole of each list, each link with its own name', async () => {
    await open('out', WELL);

    const latest = screen.getByRole('link', { name: 'Ver más novedades' });
    const fast = screen.getByRole('link', { name: 'Ver más recetas rápidas' });
    expect([latest.textContent, fast.textContent]).toEqual(['Ver más', 'Ver más']);
    expect(latest.getAttribute('href')).toBe('/explore/latest');
    expect(fast.getAttribute('href')).toBe('/explore/quick');
  });

  // h3
  it.each([
    ['in', 'Ir a mis recetas', '/recipes'],
    ['out', 'Iniciar sesión', '/sign-in'],
  ] as const)('says that nobody published anything yet, signed %s', async (who, name, href) => {
    await open(who, { ...WELL, [LATEST]: list([]), [QUICK]: list([]) });

    expect(screen.getByRole('heading', { level: 2, name: 'Todavía no hay recetas' })).toBeDefined();
    expect(
      screen.getByText('Publica la primera: aparecerá aquí para todo el mundo.'),
    ).toBeDefined();
    expect(screen.getByRole('link', { name }).getAttribute('href')).toBe(href);
    expect(screen.queryByRole('link', { name: 'Mis recetas' })).toBeNull();
  });

  it.each([LATEST, QUICK])('says that it could not load %s, and tries again', async (broken) => {
    const answers = { ...WELL, [broken]: json({}, 500) };
    await open('out', answers);
    expect(screen.getByText(/no hemos podido cargar las recetas/)).toBeDefined();

    answers[broken] = WELL[broken] as Answer;
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await act(settle);

    expect(blocks()).toEqual(['Novedades', 'Rápidas']);
  });

  it("offers the way to one's own recipes when it cannot load those of others", async () => {
    await open('in', { ...WELL, [LATEST]: json({}, 500) });
    expect(screen.getByRole('link', { name: 'Mis recetas' }).getAttribute('href')).toBe('/recipes');
  });

  it('reports an answer outside the contract, and nothing of it', async () => {
    const { reportError } = await open('out', { ...WELL, [LATEST]: json({ recipes: 'gluten' }) });

    expect(screen.getByText(/no hemos podido cargar las recetas/)).toBeDefined();
    expect(reportError).toHaveBeenCalledExactlyOnceWith(
      new CodedError(CODES.API_CONTRACT_MISMATCH),
    );
  });
});

describe('the whole list of a block', () => {
  it.each([
    ['latest', 'Novedades', LATEST, 10],
    ['quick', 'Rápidas', QUICK, 5],
  ] as const)('%s', async (path, name, request, count) => {
    const { requests } = await open('out', WELL, path);

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(name);
    expect(screen.queryAllByText('Listas en 30 minutos o menos.')).toHaveLength(
      path === 'quick' ? 1 : 0,
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(count);
    expect(screen.getAllByText('@marta_cocina').length).toBeGreaterThan(0);
    expect(requests).toEqual([request]);
  });

  it('says that there is nothing yet', async () => {
    await open('out', { ...WELL, [QUICK]: list([]) }, 'quick');
    expect(screen.getByText('Todavía no hay recetas')).toBeDefined();
  });
});
