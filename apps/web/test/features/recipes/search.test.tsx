import type { RecipeSearchRequest, RecipeSearchResponse } from '@cocotta/contracts';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Router } from 'wouter';

import { FROM_SEARCH_STATE } from '../../../src/features/recipes/recipe-routes';
import { SearchContainer } from '../../../src/features/recipes/search-container';
import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession } from '../../../src/shared/session/session';
import { SessionProvider } from '../../../src/shared/session/session-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';
import { fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

// Searching the public recipes (b1 to b8 of M4, MKT-2, S5): what it asks for, what it says and where
// the focus goes.

type Recipe = RecipeSearchResponse['recipes'][number];

const recipe = (id: string): Recipe => ({
  id,
  title: `Receta ${id}`,
  alias: 'marta_cocina',
  totalMinutes: 25,
  difficulty: 'easy',
  photo: null,
  allergens: { status: 'not_declared' },
  unknownIngredients: 0,
});

type Answer = () => Promise<Response>;
const found = (ids: string, total = ids.length, next: string | null = null): Answer => {
  const body: RecipeSearchResponse = { recipes: ids.split('').map(recipe), next, total };
  return () => Promise.resolve(Response.json(body));
};
const failure: Answer = () => Promise.resolve(Response.json({}, { status: 500 }));

let bodies: RecipeSearchRequest[];
let addresses: string[];
let answer: Answer;
let reportError: ReturnType<typeof vi.fn<ReportHandledError>>;

/** Opens the screen for who has the account `uid`, or no session, once the page knows it. */
async function open(first: Answer = found('ab', 34), uid?: string) {
  const page = await openUnknown(first);
  await page.know(uid);
  return page;
}

async function openUnknown(first: Answer = found('ab', 34)) {
  answer = first;
  const identity = fakeIdentity();
  const session = createSession(() => Promise.resolve(identity.auth));
  const client = createApiClient('http://api.test', session);
  const { unmount } = render(
    <AppIntlProvider>
      <SessionProvider session={session}>
        <Router>
          <ScreenFocus>
            <SearchContainer client={client} reportError={reportError} />
          </ScreenFocus>
        </Router>
      </SessionProvider>
    </AppIntlProvider>,
  );
  await act(settle);
  const know = async (uid?: string) => {
    act(() => {
      identity.emit(uid === undefined ? null : fakeUser({ uid }));
    });
    await act(settle);
  };
  return { unmount, know };
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: /^Buscar por título/ });
const count = () => screen.queryByRole('heading', { level: 2 })?.textContent;
const cards = () => screen.queryAllByRole('link', { name: /^Receta/ });
const chips = () =>
  screen.queryAllByRole('button', { name: /^Quitar el filtro/ }).map((one) => one.textContent);
const last = () => bodies.at(-1);

/** Presses a control as the keyboard does, with the focus on it, and waits for the answer. */
async function press(control: HTMLElement) {
  act(() => {
    control.focus();
  });
  fireEvent.click(control);
  await act(settle);
}
const write = (text: string) => fireEvent.change(field(), { target: { value: text } });

/** Marks what `names` say in the sheet of the filters. */
async function mark(...names: string[]) {
  await press(button(/^Filtros/));
  for (const name of names) {
    const sheet = within(screen.getByRole('dialog', { name: 'Filtros' }));
    fireEvent.click(sheet.queryByRole('radio', { name }) ?? sheet.getByRole('checkbox', { name }));
  }
}
async function filterBy(...names: string[]) {
  await mark(...names);
  await press(button('Ver recetas'));
}

beforeEach(() => {
  bodies = [];
  addresses = [];
  reportError = vi.fn<ReportHandledError>();
  window.history.replaceState(null, '', '/search');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      addresses.push(request.url);
      bodies.push((await request.json()) as RecipeSearchRequest);
      return answer();
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

describe('searching the public recipes', () => {
  it('starts with every recipe, and says how many there are', async () => {
    await open();

    expect(bodies).toEqual([{}]);
    expect(count()).toBe('34 recetas');
    expect(cards()).toHaveLength(2);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Buscar');
  });

  it('searches when the person sends it, not with each letter, and keeps the focus there', async () => {
    await open();
    answer = found('a');

    write('  calabaza ');
    await act(settle);
    expect(bodies).toHaveLength(1);
    await press(button('Buscar'));

    expect(last()).toEqual({ text: 'calabaza' });
    expect(count()).toBe('1 resultado para «calabaza»');
    expect(document.activeElement).toBe(button('Buscar'));
  });

  // ADR-0018 § 8: what someone leaves out can say something about their health.
  it('puts nothing of what it searches in an address', async () => {
    await open();
    write('calabaza');
    await filterBy('gluten');

    expect(window.location.href).toMatch(/\/search$/);
    expect(new Set(addresses)).toEqual(new Set(['http://api.test/public/recipes/search']));
  });

  it('asks again for the same thing when the person sends it again', async () => {
    await open();
    await press(button('Buscar'));

    expect(bodies).toEqual([{}, {}]);
  });

  it('changes nothing with the filters until «Ver recetas», which also searches what is written', async () => {
    await open();
    write('arroz');
    await mark('Hasta 30 min', 'Difícil', 'Fácil', 'gluten', 'frutos de cáscara');
    await act(settle);
    expect(bodies).toHaveLength(1);

    await press(button('Ver recetas'));

    expect(last()).toEqual({
      text: 'arroz',
      maxMinutes: 30,
      difficulties: ['easy', 'hard'],
      excludedAllergens: ['gluten', 'nuts'],
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(button('Filtros (5)')).toBe(document.activeElement);
    expect(chips()).toEqual([
      'Hasta 30 min',
      'Fácil',
      'Difícil',
      'Excluir gluten',
      'Excluir frutos de cáscara',
    ]);
  });

  it('leaves the filters as they were when the sheet is closed', async () => {
    await open();
    await filterBy('gluten');
    await mark('gluten', 'leche');
    await press(button('Cerrar'));

    expect(chips()).toEqual(['Excluir gluten']);
    expect(bodies).toHaveLength(2);
    await press(button(/^Filtros/));
    expect(screen.getByRole('checkbox', { name: 'gluten' }).ariaChecked).toBe('true');
    expect(screen.getByRole('checkbox', { name: 'leche' }).ariaChecked).toBe('false');
  });

  it('unmarks everything without closing the sheet or searching', async () => {
    await open();
    await filterBy('Hasta 15 min', 'Media', 'gluten');
    await press(button(/^Filtros/));
    await press(button('Desmarcar todo'));

    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Cualquiera' }).checked).toBe(true);
    expect(
      screen.getAllByRole('checkbox').every(({ ariaChecked }) => ariaChecked === 'false'),
    ).toBe(true);
    expect(bodies).toHaveLength(2);

    await press(button('Ver recetas'));

    expect(last()).toEqual({});
    expect(chips()).toEqual([]);
  });

  it('takes out one filter, searches what is written, and gives the focus to the next one', async () => {
    await open();
    await filterBy('Hasta 30 min', 'Fácil', 'gluten');
    write('arroz');

    await press(button('Quitar el filtro: Fácil'));

    expect(last()).toEqual({ text: 'arroz', maxMinutes: 30, excludedAllergens: ['gluten'] });
    expect(document.activeElement).toBe(button('Quitar el filtro: Excluir gluten'));

    await press(button('Quitar el filtro: Excluir gluten'));
    expect(document.activeElement).toBe(button('Quitar el filtro: Hasta 30 min'));

    await press(button('Quitar el filtro: Hasta 30 min'));
    expect(document.activeElement).toBe(button('Filtros'));
    expect(last()).toEqual({ text: 'arroz' });
  });

  // The sheet says it before it filters, and each recipe says it of its own ingredients (S5).
  it('says what depends on the brand in the filters, and not again over the recipes', async () => {
    await open();
    await press(button(/^Filtros/));
    expect(screen.getByText(/podrían llevarlos según la marca/)).toBeDefined();

    await press(button('Cerrar'));
    await filterBy('gluten');
    expect(chips()).toEqual(['Excluir gluten']);
    const outside = screen.queryAllByText(/según la marca/).filter((one) => !one.closest('dialog'));
    expect(outside).toEqual([]);
  });

  it.each([
    ['cordero', [], 'No hemos encontrado recetas con «cordero». Prueba con otra palabra.'],
    ['', ['gluten'], 'Ninguna receta cumple todos los filtros. Quita alguno para ver más.'],
    [
      'cordero',
      ['Hasta 15 min'],
      'Ninguna receta con «cordero» cumple todos los filtros. Prueba con otra palabra o quita algún filtro.',
    ],
    ['', [], 'Todavía no hay recetas'],
  ])('says why there are none with %j and %j', async (text, filters, why) => {
    await open(found(''));
    write(text);
    await filterBy(...filters);

    expect(count()).toBe(text === '' ? 'Ninguna receta' : `Ningún resultado para «${text}»`);
    expect(screen.getByText(why).closest('[role="status"]')).not.toBeNull();
  });

  // Otherwise, someone could open one that they have just left out.
  it('takes the recipes away while it searches, and says it', async () => {
    await open();
    let arrive = (): void => undefined;
    const slow = found('c');
    answer = () =>
      new Promise((resolve) => {
        arrive = () => {
          resolve(slow());
        };
      });
    await filterBy('gluten');

    expect(cards()).toHaveLength(0);
    expect(count()).toBeUndefined();
    expect(screen.getByText('Buscando recetas…').closest('[role="status"]')).not.toBeNull();
    expect(screen.queryByText(/cargando recetas/)).toBeNull();

    arrive();
    await act(settle);
    expect(cards()).toHaveLength(1);
  });

  it('never shows the answer of a search that is no longer the one asked for', async () => {
    await open();
    const late: ((response: Response) => void)[] = [];
    answer = () => new Promise((resolve) => late.push(resolve));
    await press(button('Buscar'));
    answer = found('c');
    await filterBy('gluten');

    late[0]?.(await found('xyz')());
    await act(settle);

    expect(cards().map((one) => one.getAttribute('href'))).toEqual(['/recipes/c']);
  });

  it('keeps what is written after a failure, and «Reintentar» goes to «Buscar» once it works', async () => {
    await open();
    write('arroz');
    answer = failure;
    await filterBy('gluten');

    expect(
      screen.getByText(/^no hemos podido cargar las recetas/).closest('[role="alert"]'),
    ).not.toBeNull();
    expect(count()).toBeUndefined();

    await press(button('Reintentar'));
    expect(document.activeElement).toBe(button('Reintentar'));

    answer = found('a');
    await press(button('Reintentar'));

    expect(last()).toEqual({ text: 'arroz', excludedAllergens: ['gluten'] });
    expect(field().value).toBe('arroz');
    expect(document.activeElement).toBe(button('Buscar'));
    expect(count()).toBe('1 resultado para «arroz»');
  });

  it('brings the next page of the same search, and gives the focus to its first recipe', async () => {
    const next = `2026-12-24T10:00:00.000000Z~00000000-0000-4000-8000-000000000001`;
    await open(found('ab', 3, next));
    write('arroz');
    await filterBy('gluten');
    answer = found('c', 3);

    await press(button('Ver más'));

    expect(last()).toEqual({ text: 'arroz', excludedAllergens: ['gluten'], after: next });
    expect(cards()).toHaveLength(3);
    expect(document.activeElement).toBe(cards()[2]);
    expect(count()).toBe('3 resultados para «arroz»');
  });

  it('is as it was for whoever comes back from a recipe, with the focus on its card', async () => {
    const { unmount } = await open();
    write('arroz');
    await filterBy('gluten');
    const card = cards()[1] as HTMLElement;
    card.addEventListener('click', (event) => {
      event.preventDefault();
    });
    fireEvent.click(card);
    unmount();
    // Back on its entry of the history, which kept its state.
    window.history.replaceState(window.history.state, '', '/search');
    await open();

    expect(last()).toEqual({ text: 'arroz', excludedAllergens: ['gluten'] });
    expect(field().value).toBe('arroz');
    expect(chips()).toEqual(['Excluir gluten']);
    expect(document.activeElement?.getAttribute('href')).toBe('/recipes/b');
  });

  it('says to a recipe that it opened it, so that its tab stays open', async () => {
    await open();
    fireEvent.click(cards()[0] as HTMLElement);

    expect(window.location.pathname).toBe('/recipes/a');
    expect(window.history.state).toEqual(FROM_SEARCH_STATE);
  });

  it('starts again when its entry says nothing that it can read', async () => {
    window.history.replaceState({ recipeSearch: { excludedAllergens: ['kryptonite'] } }, '');
    await open();

    expect(last()).toEqual({});
    expect(chips()).toEqual([]);
  });

  // Without the others, someone who left out gluten would see recipes with it.
  it('keeps every part of its entry that it can read when another cannot be', async () => {
    const recipeSearch = {
      text: 'a'.repeat(81),
      maxMinutes: 0,
      difficulties: ['easy', 'heroic'],
      excludedAllergens: ['kryptonite', 'gluten'],
    };
    window.history.replaceState({ recipeSearch }, '');
    await open();

    expect(last()).toEqual({ difficulties: ['easy'], excludedAllergens: ['gluten'] });
    expect(chips()).toEqual(['Fácil', 'Excluir gluten']);
  });

  // Some keyboards write past the limit of the field while they compose a word.
  it('cuts a text that is too long, and keeps the filters', async () => {
    await open();
    await filterBy('gluten');
    write('a'.repeat(90));
    await press(button('Buscar'));

    expect(last()).toEqual({ text: 'a'.repeat(80), excludedAllergens: ['gluten'] });
    expect(chips()).toEqual(['Excluir gluten']);
  });

  it('reports an answer that breaks the contract, and offers to try again', async () => {
    await open(() => Promise.resolve(Response.json({ recipes: [], next: null })));

    expect(reportError).toHaveBeenCalledWith(new CodedError(CODES.API_CONTRACT_MISMATCH));
    expect(button('Reintentar')).toBeDefined();
  });
});

// What someone leaves out can say something about their health (ADR-0018 § 8), and the entries of the
// history stay in the tab when they sign out.
describe('whose search it is', () => {
  /** Searches with the account `uid`, or without a session, and leaves the screen. */
  async function searchAs(uid?: string) {
    const { unmount } = await open(found('ab', 34), uid);
    write('calabaza');
    await filterBy('gluten');
    expect(last()).toEqual({ text: 'calabaza', excludedAllergens: ['gluten'] });
    unmount();
    bodies = [];
  }

  it.each([
    ['another account', 'uid-b'],
    ['whoever has no session', undefined],
  ])('shows nothing of the search of an account to %s', async (_, uid) => {
    await searchAs('uid-a');
    await open(found('ab', 34), uid);

    expect(bodies).toEqual([{}]);
    expect(field().value).toBe('');
    expect(chips()).toEqual([]);
  });

  it('lets the next person search from there, without losing the focus', async () => {
    await searchAs('uid-a');
    await open(found('ab', 34), 'uid-b');
    write('lentejas');
    await press(button('Buscar'));

    expect(last()).toEqual({ text: 'lentejas' });
    expect(document.activeElement).toBe(button('Buscar'));
  });

  it('keeps the search of an account for that account', async () => {
    await searchAs('uid-a');
    await open(found('ab', 34), 'uid-a');

    expect(bodies).toEqual([{ text: 'calabaza', excludedAllergens: ['gluten'] }]);
    expect(field().value).toBe('calabaza');
  });

  it('keeps the search made without a session for who signs in, and only for them', async () => {
    await searchAs();
    const { unmount } = await open(found('ab', 34), 'uid-a');
    expect(field().value).toBe('calabaza');
    unmount();
    bodies = [];
    await open();

    expect(bodies).toEqual([{}]);
    expect(field().value).toBe('');
  });

  it('asks for nothing until it knows whose it is, so that no recipe left out shows up', async () => {
    await searchAs('uid-a');
    const { know } = await openUnknown();
    expect(bodies).toEqual([]);
    expect(screen.queryByRole('heading')).toBeNull();
    await know('uid-a');

    expect(bodies).toEqual([{ text: 'calabaza', excludedAllergens: ['gluten'] }]);
  });

  it('forgets what its person was writing when they sign out in another tab', async () => {
    const { know } = await open(found('ab', 34), 'uid-a');
    write('sin gluten');
    await know('uid-b');

    expect(field().value).toBe('');
  });

  it('forgets it on the screen when its person signs out in another tab', async () => {
    const { know } = await open(found('ab', 34), 'uid-a');
    write('calabaza');
    await filterBy('gluten');
    await know();

    expect(last()).toEqual({});
    expect(field().value).toBe('');
    expect(chips()).toEqual([]);
  });
});
