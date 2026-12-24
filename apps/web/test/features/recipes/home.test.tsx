import type { PublicRecipeListResponse } from '@cocotta/contracts';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
      // As the real one, it gives up when its signal says so.
      const aborted = new Promise<never>((_resolve, reject) => {
        request.signal.addEventListener('abort', () => {
          reject(new DOMException('', 'TimeoutError'));
        });
      });
      return Promise.race([answer(), aborted]);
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
  const { unmount } = render(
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
  return { requests, reportError, unmount };
}

const blocks = () => screen.getAllByRole('heading', { level: 2 }).map((one) => one.textContent);
const shownIn = (name: string) =>
  within(screen.getByRole('region', { name }))
    .getAllByRole('link', { name: /^Receta/ })
    .map((one) => one.getAttribute('href')?.at(-1));

/** Presses a control as the keyboard does, with the focus on it. */
function pressFocused(control: HTMLElement) {
  act(() => {
    control.focus();
  });
  fireEvent.click(control);
}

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

  it('keeps the focus while it tries again, and gives it to the title once it can', async () => {
    let answer: (response: Response) => void = () => undefined;
    const answers = { ...WELL, [LATEST]: json({}, 500) };
    await open('out', answers);
    const again = screen.getByRole('button', { name: 'Reintentar' });

    answers[LATEST] = () => new Promise((resolve) => (answer = resolve));
    pressFocused(again);
    await act(settle);
    expect(document.activeElement).toBe(again);
    expect(again.getAttribute('aria-disabled')).toBe('true');

    answer(Response.json({ recipes: slow, next: null }));
    await act(settle);
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
  });

  // An API that takes the connection and never answers (the time that M0 gave it).
  it('gives up on an API that does not answer in 15 seconds', async () => {
    const deadline = new AbortController();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(deadline.signal);
    try {
      await open('out', { ...WELL, [LATEST]: () => new Promise(() => undefined) });
      expect(screen.getByText(/cargando recetas/)).toBeDefined();
      expect(timeout).toHaveBeenCalledWith(15_000);

      deadline.abort();
      await act(settle);

      expect(screen.getByText(/no hemos podido cargar las recetas/)).toBeDefined();
    } finally {
      timeout.mockRestore();
    }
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

  describe('when the person comes back from a recipe', () => {
    const SECOND = `${LATEST}?after=second`;
    const THIRD = `${LATEST}?after=third`;
    const PAGES: Record<string, Answer> = {
      [LATEST]: list(slow, 'second'),
      [SECOND]: list(quick, 'third'),
      [THIRD]: list([recipe('z')]),
    };
    const card = (id: string) => screen.getByRole('link', { name: new RegExp(`^Receta ${id}`) });

    /** Opens the list with two pages, and one of the second; what comes back is the list again. */
    async function leaveFrom(id: string) {
      vi.stubGlobal('scrollTo', vi.fn());
      const { unmount } = await open('out', PAGES, 'latest');
      fireEvent.click(screen.getByRole('button', { name: 'Ver más' }));
      await act(settle);
      fireEvent.click(card(id));
      unmount();
    }
    afterEach(() => {
      window.history.replaceState(null, '');
    });

    it('brings what was on the list, with the focus on that recipe', async () => {
      await leaveFrom('3');
      const { requests } = await open('out', PAGES, 'latest');

      expect(requests).toEqual([LATEST, SECOND]);
      expect(screen.getAllByRole('listitem')).toHaveLength(10);
      expect(document.activeElement).toBe(card('3'));

      fireEvent.click(screen.getByRole('button', { name: 'Ver más' }));
      await act(settle);
      expect(document.activeElement).toBe(card('z'));
    });

    it('does it once: the list starts again when it is loaded again', async () => {
      await leaveFrom('3');
      const { unmount } = await open('out', PAGES, 'latest');
      unmount();
      const { requests } = await open('out', PAGES, 'latest');

      expect(requests).toEqual([LATEST]);
      expect(document.activeElement).toBe(document.body);
    });

    it('shows what could come when a page fails, and goes on from there', async () => {
      await leaveFrom('3');
      const answers = { ...PAGES, [SECOND]: json({}, 500) };
      const { requests } = await open('out', answers, 'latest');
      expect(screen.getAllByRole('listitem')).toHaveLength(5);

      answers[SECOND] = PAGES[SECOND] as Answer;
      fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
      await act(settle);

      expect(screen.getAllByRole('listitem')).toHaveLength(10);
      expect(requests).toEqual([LATEST, SECOND, SECOND]);
    });

    it('leaves the focus alone if the person has already moved it', async () => {
      await leaveFrom('3');
      const elsewhere = document.body.appendChild(document.createElement('button'));
      elsewhere.focus();
      await open('out', PAGES, 'latest');

      expect(screen.getAllByRole('listitem')).toHaveLength(10);
      expect(document.activeElement).toBe(elsewhere);
      elsewhere.remove();
    });

    it('also at home', async () => {
      const { unmount } = await open('out', WELL);
      fireEvent.click(card('2'));
      unmount();
      await open('out', WELL);
      expect(document.activeElement).toBe(card('2'));
    });
  });

  it('says that there is nothing yet', async () => {
    await open('out', { ...WELL, [QUICK]: list([]) }, 'quick');
    expect(screen.getByText('Todavía no hay recetas')).toBeDefined();
  });
});
