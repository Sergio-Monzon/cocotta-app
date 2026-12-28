import type { PublicCollectionPageResponse, PublicRecipeListResponse } from '@cocotta/contracts';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Router } from 'wouter';

import { HomeContainer } from '../../../src/features/recipes/home-container';
import { QuickRecipesContainer } from '../../../src/features/recipes/quick-recipes-container';
import {
  EXPLORE_PATH,
  EXPLORE_QUICK_PATH,
  screenOf,
} from '../../../src/features/recipes/recipe-routes';
import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession, type SessionIdentity } from '../../../src/shared/session/session';
import { keepSignedInMark } from '../../../src/shared/session/signed-in-mark';
import { SessionProvider } from '../../../src/shared/session/session-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';
import { fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

// The home page, Explorar, with its two tabs (D-EXPLORETABS), and the list «Recetas rápidas».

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
const slow = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) => recipe(id));
const quick = ['1', '2', '3', '4', '5'].map((id) => recipe(id, 25));

type Answer = () => Promise<Response>;
const json =
  (body: unknown, status = 200): Answer =>
  () =>
    Promise.resolve(Response.json(body, { status }));
const list = (recipes: readonly Recipe[], next: string | null = null) => json({ recipes, next });

const collection = (id: string): PublicCollectionPageResponse['collections'][number] => ({
  id,
  name: `Colección ${id}`,
  alias: 'lucia.guisa',
  recipeCount: 5,
  photo: null,
});
const collections = (ids: readonly string[], next: string | null = null) =>
  json({ collections: ids.map(collection), next });

const LATEST = 'GET /public/recipes';
const COLLECTIONS = 'GET /public/collections';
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
    avatar: { kind: 'initial' },
  });
const WELL: Record<string, Answer> = {
  [LATEST]: list(slow),
  [COLLECTIONS]: collections(['x', 'y']),
  [QUICK]: list(quick),
  [ME]: me('diario'),
};

async function open(
  /** `stranger` is `unknown` on a device where nobody has signed in. */
  who: 'in' | 'out' | 'unknown' | 'stranger',
  answers: Record<string, Answer>,
  /** Without it, the address that is open. */
  path?: string,
) {
  if (path !== undefined) window.history.pushState(null, '', path);
  keepSignedInMark(who === 'in' || who === 'unknown');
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
    who === 'unknown' || who === 'stranger'
      ? new Promise<SessionIdentity>(() => undefined)
      : Promise.resolve(identity.auth),
  );
  const client = createApiClient('http://api.test', session);
  const reportError = vi.fn<ReportHandledError>();
  const { unmount } = render(
    <AppIntlProvider>
      <SessionProvider session={session}>
        <Router>
          <ScreenFocus screenOf={screenOf}>
            <Route path={EXPLORE_PATH}>
              {({ view }) => (
                <HomeContainer
                  inCollections={view !== undefined}
                  client={client}
                  reportError={reportError}
                />
              )}
            </Route>
            <Route path={EXPLORE_QUICK_PATH}>
              <QuickRecipesContainer client={client} reportError={reportError} />
            </Route>
          </ScreenFocus>
        </Router>
      </SessionProvider>
    </AppIntlProvider>,
  );
  await act(settle);
  if (who === 'in' || who === 'out') {
    act(() => {
      identity.emit(who === 'in' ? fakeUser() : null);
    });
    await act(settle);
  }
  return { requests, reportError, unmount };
}

const HOME = '/';
const IN_COLLECTIONS = '/explore/collections';
const QUICK_LIST = '/explore/quick';
const tabs = () => screen.queryByRole('navigation', { name: 'Explorar' });
const tab = (name: string) =>
  within(screen.getByRole('navigation', { name: 'Explorar' })).getByRole('link', { name });
const card = (id: string) => screen.getByRole('link', { name: new RegExp(`^Receta ${id}\\b`) });
const row = (id: string) => screen.getByRole('link', { name: new RegExp(`^Colección ${id}\\b`) });
const shown = (kind: 'Receta' | 'Colección') =>
  screen
    .queryAllByRole('link', { name: new RegExp(`^${kind} `) })
    .map((one) => one.getAttribute('href')?.at(-1))
    .join('');
const quickLink = () => screen.queryByRole('link', { name: 'Recetas rápidas' });
const pressMore = async (name = 'Ver más recetas') => {
  fireEvent.click(screen.getByRole('button', { name }));
  await act(settle);
};

/** Presses a control as the keyboard does, with the focus on it. */
function pressFocused(control: HTMLElement) {
  act(() => {
    control.focus();
  });
  fireEvent.click(control);
}

describe('the home page', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  it('shows six recipes and two tabs, and asks for nothing of an account', async () => {
    const { requests } = await open('out', WELL, HOME);

    expect(shown('Receta')).toBe('abcdef');
    expect(shown('Colección')).toBe('');
    expect(tab('Recetas').getAttribute('aria-current')).toBe('page');
    expect(tab('Colecciones').getAttribute('href')).toBe(IN_COLLECTIONS);
    expect(quickLink()).toBeNull();
    expect(document.title).toBe('Cocotta');
    expect(requests.sort()).toEqual([COLLECTIONS, LATEST]);
  });

  it('shows the rest with «Ver más», with the focus on the first new one, and goes on', async () => {
    const answers = { ...WELL, [LATEST]: list(slow, 'n'), [`${LATEST}?after=n`]: list(quick) };
    await open('out', answers, HOME);
    const more = screen.getByRole('button', { name: 'Ver más recetas' });
    expect(more.textContent).toBe('Ver más');

    pressFocused(more);
    await act(settle);
    expect(shown('Receta')).toBe('abcdefgh');
    expect(document.activeElement).toBe(card('g'));

    await pressMore();
    expect(shown('Receta')).toBe('abcdefgh12345');
    expect(screen.queryByRole('button', { name: 'Ver más recetas' })).toBeNull();
  });

  it('lists the collections in the other tab, each one with who made it', async () => {
    await open('out', WELL, HOME);
    const scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);

    fireEvent.click(tab('Colecciones'));

    expect(window.location.pathname).toBe(IN_COLLECTIONS);
    expect(row('x').textContent).toBe('Colección x @lucia.guisa 5 recetas');
    expect(row('x').getAttribute('href')).toBe('/collections/x');
    expect(shown('Colección')).toBe('xy');
    expect(shown('Receta')).toBe('');
    expect(tab('Colecciones').getAttribute('aria-current')).toBe('page');
    expect(document.title).toBe('Colecciones · Cocotta');
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Colecciones' }));
    // The page stays where it was: it is the same screen.
    expect(scrollTo).not.toHaveBeenCalled();
  });

  // D-COLLECTIONPHOTO: the name of the collection says which one it is, so nobody hears the photo.
  it('shows a photo of each collection, or the pile of plates if there is none or it fails', async () => {
    const photo = 'https://photos.example/small.webp';
    await open(
      'out',
      {
        ...WELL,
        [COLLECTIONS]: json({
          collections: [{ ...collection('x'), photo }, collection('y')],
          next: null,
        }),
      },
      IN_COLLECTIONS,
    );
    const imageOf = (id: string) => {
      const row = screen.getByRole('link', { name: `Colección ${id} @lucia.guisa 5 recetas` });
      const image = row.querySelector('img');
      if (image === null) throw new Error('The row has no picture');
      return image;
    };

    expect(imageOf('x').getAttribute('src')).toBe(photo);
    expect(imageOf('x').getAttribute('loading')).toBe('lazy');
    expect(imageOf('x').getAttribute('alt')).toBe('');
    expect(imageOf('y').getAttribute('src')).toContain('plate-stack');

    fireEvent.error(imageOf('x'));

    expect(imageOf('x').getAttribute('src')).toContain('plate-stack');
    expect(imageOf('x').getAttribute('alt')).toBe('');
  });

  it('opens on the collections at their address, without taking the focus', async () => {
    await open('out', WELL, IN_COLLECTIONS);

    expect(shown('Colección')).toBe('xy');
    expect(document.title).toBe('Colecciones · Cocotta');
    expect(document.activeElement).toBe(document.body);
  });

  it('brings more collections with their own «Ver más»', async () => {
    const answers = {
      ...WELL,
      [COLLECTIONS]: collections(['x', 'y'], 'n'),
      [`${COLLECTIONS}?after=n`]: json({}, 500),
    };
    await open('out', answers, IN_COLLECTIONS);

    pressFocused(screen.getByRole('button', { name: 'Ver más colecciones' }));
    expect(screen.getByText(/cargando colecciones/)).toBeDefined();
    await act(settle);
    expect(screen.getByText(/no hemos podido cargar las colecciones/)).toBeDefined();
    expect(shown('Colección')).toBe('xy');

    answers[`${COLLECTIONS}?after=n`] = collections(['z']);
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await act(settle);
    expect(shown('Colección')).toBe('xyz');
    expect(document.activeElement).toBe(row('z'));
  });

  // The PO's decision of 25/12/2026: only here, and not on a profile.
  it('goes back once from the collections to the recipes, whatever tabs the person went through', async () => {
    window.history.pushState(null, '', '/search');
    await open('out', WELL, HOME);
    await pressMore();
    const before = window.history.length;

    for (let times = 0; times < 3; times += 1) {
      fireEvent.click(tab('Colecciones'));
      expect(shown('Colección')).toBe('xy');
      fireEvent.click(tab('Recetas'));
      await waitFor(() => {
        expect(window.location.pathname).toBe(HOME);
      });
    }
    fireEvent.click(tab('Colecciones'));
    // Pressing the one that is open changes nothing.
    fireEvent.click(tab('Colecciones'));
    expect(window.history.length).toBe(before + 1);

    act(() => {
      window.history.back();
    });
    // What «Ver más» brought is still there.
    await waitFor(() => {
      expect(shown('Receta')).toBe('abcdefgh');
    });
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Recetas' }));

    act(() => {
      window.history.back();
    });
    await waitFor(() => {
      expect(window.location.pathname).toBe('/search');
    });
  });

  it('goes to the recipes in the same entry when nothing is behind the collections', async () => {
    await open('out', WELL, IN_COLLECTIONS);
    const before = window.history.length;

    fireEvent.click(tab('Recetas'));

    expect([window.location.pathname, shown('Receta')]).toEqual([HOME, 'abcdef']);
    expect(window.history.length).toBe(before);
  });

  it.each([HOME, IN_COLLECTIONS])(
    'has no tabs at %s without collections, and shows the recipes',
    async (path) => {
      await open('out', { ...WELL, [COLLECTIONS]: collections([]) }, path);

      expect(tabs()).toBeNull();
      expect(screen.queryByText('Colecciones')).toBeNull();
      expect(shown('Receta')).toBe('abcdef');
      expect(document.title).toBe('Cocotta');
    },
  );

  describe('the way to the quick recipes', () => {
    it('goes above the recipes of whoever cooks every day', async () => {
      const { requests } = await open('in', WELL, HOME);

      expect(quickLink()?.getAttribute('href')).toBe(QUICK_LIST);
      const place = quickLink()?.compareDocumentPosition(card('a')) ?? 0;
      expect(place & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(requests.sort()).toEqual([ME, COLLECTIONS, LATEST, QUICK]);

      fireEvent.click(tab('Colecciones'));
      expect(quickLink()).toBeNull();
    });

    it.each(['gusto', null])('is not there for whoever answered %s', async (answer) => {
      const { requests } = await open('in', { ...WELL, [ME]: me(answer) }, HOME);

      expect(quickLink()).toBeNull();
      expect(shown('Receta')).toBe('abcdef');
      expect(requests).not.toContain(QUICK);
    });

    it.each([
      ['there is none', { [QUICK]: list([]) }],
      ['they could not come', { [QUICK]: json({}, 500) }],
      ['it cannot know how the person cooks', { [ME]: json({}, 500) }],
    ])('is not there when %s', async (_case, changes) => {
      await open('in', { ...WELL, ...changes }, HOME);

      expect(quickLink()).toBeNull();
      expect(shown('Receta')).toBe('abcdef');
    });

    // The SDK takes a while, and there is nobody to wait for (ADR-0011).
    it('waits for nobody on a device where no one has signed in', async () => {
      const { requests } = await open('stranger', WELL, HOME);

      expect(shown('Receta')).toBe('abcdef');
      expect(quickLink()).toBeNull();
      expect(requests.sort()).toEqual([COLLECTIONS, LATEST]);
    });

    it('holds the recipes until it is known, so that nothing moves them, but not forever', async () => {
      vi.useFakeTimers();
      try {
        const opening = open('unknown', WELL, HOME);
        await vi.advanceTimersByTimeAsync(100);
        await opening;
        expect(screen.getByText(/cargando recetas/)).toBeDefined();
        expect(shown('Receta')).toBe('');

        await act(() => vi.advanceTimersByTimeAsync(3000));

        expect(shown('Receta')).toBe('abcdef');
        expect(quickLink()).toBeNull();
      } finally {
        vi.useRealTimers();
      }
    });
  });

  // The title takes the focus after a change of screen: a new one would lose it when the recipes arrive.
  it('keeps the title, and the focus on it, when the recipes arrive', async () => {
    let answer: (response: Response) => void = () => undefined;
    const answers = {
      ...WELL,
      [LATEST]: () => new Promise<Response>((resolve) => (answer = resolve)),
    };
    await open('out', answers, HOME);
    const title = screen.getByRole('heading', { level: 1 });
    act(() => {
      title.focus();
    });

    answer(Response.json({ recipes: slow, next: null }));
    await act(settle);

    expect(shown('Receta')).toBe('abcdef');
    expect(document.activeElement).toBe(title);
    expect(title.isConnected).toBe(true);
  });

  // h3
  it.each([
    ['in', 'Ir a mis recetas', '/recipes'],
    ['out', 'Iniciar sesión', '/sign-in'],
  ] as const)('says that nobody published anything yet, signed %s', async (who, name, href) => {
    const answers = {
      ...WELL,
      [LATEST]: list([]),
      [QUICK]: list([]),
      [COLLECTIONS]: collections([]),
    };
    await open(who, answers, HOME);

    expect(screen.getByRole('heading', { level: 2, name: 'Todavía no hay recetas' })).toBeDefined();
    expect(
      screen.getByText('Publica la primera: aparecerá aquí para todo el mundo.'),
    ).toBeDefined();
    expect(screen.getByRole('link', { name }).getAttribute('href')).toBe(href);
  });

  it.each([LATEST, COLLECTIONS])(
    'says that it could not load %s, and tries again',
    async (broken) => {
      const answers = { ...WELL, [broken]: json({}, 500) };
      const { requests } = await open('out', answers, HOME);
      expect(screen.getByText(/no hemos podido cargar las recetas/)).toBeDefined();
      expect(shown('Receta')).toBe('');

      answers[broken] = WELL[broken] as Answer;
      fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
      await act(settle);

      expect(shown('Receta')).toBe('abcdef');
      expect(tabs()).not.toBeNull();
      // Only what failed.
      expect(requests.sort()).toEqual([COLLECTIONS, LATEST, broken].sort());
    },
  );

  it('keeps the focus while it tries again, and gives it to the title once it can', async () => {
    let answer: (response: Response) => void = () => undefined;
    const answers = { ...WELL, [LATEST]: json({}, 500) };
    await open('out', answers, HOME);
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
      await open('out', { ...WELL, [LATEST]: () => new Promise(() => undefined) }, HOME);
      expect(screen.getByText(/cargando recetas/)).toBeDefined();
      expect(timeout).toHaveBeenCalledWith(15_000);

      deadline.abort();
      await act(settle);

      expect(screen.getByText(/no hemos podido cargar las recetas/)).toBeDefined();
    } finally {
      timeout.mockRestore();
    }
  });

  it.each([LATEST, COLLECTIONS])(
    'reports an answer of %s outside the contract, and nothing of it',
    async (broken) => {
      const wrong = json({ recipes: 'gluten', collections: 'gluten' });
      const { reportError } = await open('out', { ...WELL, [broken]: wrong }, HOME);

      expect(screen.getByText(/no hemos podido cargar las recetas/)).toBeDefined();
      expect(reportError).toHaveBeenCalledExactlyOnceWith(
        new CodedError(CODES.API_CONTRACT_MISMATCH),
      );
    },
  );

  describe('when the person comes back from a recipe', () => {
    const SECOND = `${LATEST}?after=second`;
    const THIRD = `${LATEST}?after=third`;
    const PAGES: Record<string, Answer> = {
      ...WELL,
      [LATEST]: list(slow, 'second'),
      [SECOND]: list(quick, 'third'),
      [THIRD]: list([recipe('z')]),
    };
    /** Opens the list with two pages, and one of the second; what comes back is the list again. */
    async function leaveFrom(id: string) {
      vi.stubGlobal('scrollTo', vi.fn());
      const { unmount } = await open('out', PAGES, HOME);
      await pressMore();
      await pressMore();
      fireEvent.click(card(id));
      unmount();
      await goBack();
    }
    async function goBack() {
      const from = window.location.pathname;
      window.history.back();
      await waitFor(() => {
        expect(window.location.pathname).not.toBe(from);
      });
    }
    afterEach(() => {
      window.history.replaceState(null, '');
    });

    it('brings what was on the list, with the focus on that recipe', async () => {
      await leaveFrom('3');
      const { requests } = await open('out', PAGES);

      expect(requests.sort()).toEqual([COLLECTIONS, LATEST, SECOND]);
      expect(shown('Receta')).toBe('abcdefgh12345');
      expect(document.activeElement).toBe(card('3'));

      // As a real press does.
      screen.getByRole('button', { name: 'Ver más recetas' }).focus();
      fireEvent.click(screen.getByRole('button', { name: 'Ver más recetas' }));
      await act(settle);
      expect(document.activeElement).toBe(card('z'));
    });

    it('does it once: the list starts again when it is loaded again', async () => {
      await leaveFrom('3');
      const { unmount } = await open('out', PAGES);
      unmount();
      const { requests } = await open('out', PAGES);

      expect(requests.sort()).toEqual([COLLECTIONS, LATEST]);
      expect(document.activeElement).toBe(document.body);
    });

    it('shows what could come when a page fails, and goes on from there', async () => {
      await leaveFrom('3');
      const answers = { ...PAGES, [SECOND]: json({}, 500) };
      const { requests } = await open('out', answers);
      expect(shown('Receta')).toBe('abcdefgh');

      answers[SECOND] = PAGES[SECOND] as Answer;
      fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
      await act(settle);

      expect(shown('Receta')).toBe('abcdefgh12345');
      expect(requests.sort()).toEqual([COLLECTIONS, LATEST, SECOND, SECOND]);
    });

    it('leaves the focus alone if the person has already moved it', async () => {
      await leaveFrom('3');
      const elsewhere = document.body.appendChild(document.createElement('button'));
      elsewhere.focus();
      await open('out', PAGES);

      expect(shown('Receta')).toBe('abcdefgh12345');
      expect(document.activeElement).toBe(elsewhere);
      elsewhere.remove();
    });

    it('also from a collection, which brings no more recipes for it', async () => {
      const answers = {
        ...PAGES,
        [COLLECTIONS]: collections(['x', 'y'], 'n'),
        [`${COLLECTIONS}?after=n`]: collections(['z']),
      };
      vi.stubGlobal('scrollTo', vi.fn());
      const { unmount } = await open('out', answers, IN_COLLECTIONS);
      await pressMore('Ver más colecciones');
      fireEvent.click(row('z'));
      unmount();
      await goBack();
      const { requests } = await open('out', answers);

      expect(document.activeElement).toBe(row('z'));
      expect(requests.sort()).toEqual([COLLECTIONS, `${COLLECTIONS}?after=n`, LATEST]);
    });
  });
});

describe('the list «Recetas rápidas»', () => {
  it('has all of them, and says what it means', async () => {
    const { requests } = await open('out', { ...WELL, [QUICK]: list(quick, 'n') }, QUICK_LIST);

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Recetas rápidas');
    expect(screen.getByText('Listas en 30 minutos o menos.')).toBeDefined();
    expect(shown('Receta')).toBe('12345');
    expect(screen.getAllByText('@marta_cocina')).toHaveLength(5);
    expect(screen.getByRole('button', { name: 'Ver más recetas' })).toBeDefined();
    expect(requests).toEqual([QUICK]);
  });

  it('says that there is nothing yet', async () => {
    await open('out', { ...WELL, [QUICK]: list([]) }, QUICK_LIST);
    expect(screen.getByText('Todavía no hay recetas')).toBeDefined();
  });
});
