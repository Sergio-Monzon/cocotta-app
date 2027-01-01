import type { RecipeListResponse, RecipeResponse } from '@cocotta/contracts';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Router, Switch } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { MyRecipesContainer } from '../../../src/features/recipes/my-recipes-container';
import { clearDeletedRecipe } from '../../../src/features/recipes/recipe-handover';
import { RecipeContainer } from '../../../src/features/recipes/recipe-container';
import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';

// «Mis recetas», the page of a recipe and deleting it (G2 § 16, rc1, rc2, rc4, rc5 and rc6), as a
// person uses them, with the API that each test gives.

const ID = '6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';

const CROQUETAS: RecipeResponse = {
  id: ID,
  title: 'Croquetas de jamón',
  steps: ['Derrite la mantequilla.\n\nRemueve.', 'Añade la harina.'],
  servings: 6,
  activeMinutes: 75,
  totalMinutes: 270,
  difficulty: 'hard',
  photoAlt: '',
  ingredients: [
    line({ name: 'leche', quantity: 1, unit: 'l', linked: true, contains: ['milk'] }),
    line({
      name: 'harina de trigo',
      quantity: 0.5,
      unit: 'cup',
      note: 'tamizada',
      linked: true,
      contains: ['gluten'],
    }),
    line({ name: 'ajo', quantity: 2, unit: 'clove', linked: true }),
    line({ name: 'huevos', quantity: 1000, linked: true }),
    line({ name: 'sal', unit: 'to_taste', linked: true }),
    line({ name: 'Pan de mi pueblo', addedAllergens: ['celery'] }),
  ],
  allergens: { status: 'declared', allergens: ['gluten', 'milk', 'celery'] },
  photo: { large: 'https://photos.test/large.webp', small: 'https://photos.test/small.webp' },
  published: false,
};

const LENTEJAS: RecipeResponse = {
  ...CROQUETAS,
  title: 'Lentejas de mi abuela',
  steps: [],
  servings: null,
  activeMinutes: null,
  totalMinutes: null,
  difficulty: null,
  ingredients: [line({ name: 'Laurel' })],
  allergens: { status: 'not_declared' },
  photo: null,
  published: false,
};

const LIST: RecipeListResponse = {
  recipes: [
    {
      id: ID,
      title: 'Croquetas de jamón',
      totalMinutes: 270,
      difficulty: 'hard',
      hasSteps: true,
      photo: 'https://photos.test/small.webp',
      published: true,
    },
    {
      id: 'other',
      title: 'Lentejas de mi abuela',
      totalMinutes: null,
      difficulty: null,
      hasSteps: false,
      photo: null,
      published: false,
    },
  ],
  next: null,
  total: 2,
};

function line(
  changes: Partial<RecipeResponse['ingredients'][number]>,
): RecipeResponse['ingredients'][number] {
  return {
    name: '',
    quantity: null,
    unit: null,
    note: '',
    linked: false,
    contains: [],
    mayContain: [],
    addedAllergens: [],
    ...changes,
  };
}

type Answer = (request: Request) => Promise<Response>;
const json =
  (body: unknown, status = 200) =>
  () =>
    Promise.resolve(Response.json(body, { status }));

/** The screens at their addresses, as the app has them, from `path`. */
function open(path: string, answers: Record<string, Answer>) {
  const requests: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((request: Request) => {
      const key = `${request.method} ${new URL(request.url).pathname}${new URL(request.url).search}`;
      requests.push(key);
      const answer = answers[key];
      if (answer === undefined) throw new Error(`No answer for ${key}`);
      return answer(request);
    }),
  );
  const client = createApiClient('http://api.test');
  const reportError = vi.fn<ReportHandledError>();
  const location = memoryLocation({ path, record: true });
  render(
    <AppIntlProvider>
      <Router hook={location.hook}>
        <ScreenFocus>
          <Switch>
            <Route path="/recipes">
              <MyRecipesContainer
                client={client}
                reportError={reportError}
                accountId={() => undefined}
              />
            </Route>
            <Route path="/recipes/:id">
              {({ id }) => (
                <RecipeContainer
                  id={id}
                  client={client}
                  reportError={reportError}
                  accountId={() => undefined}
                />
              )}
            </Route>
          </Switch>
        </ScreenFocus>
      </Router>
    </AppIntlProvider>,
  );
  return { requests, reportError, location };
}

const title = () => screen.findByRole('heading', { level: 1 });

beforeEach(() => {
  clearDeletedRecipe();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('«Mis recetas» (rc1 and rc2)', () => {
  it('shows each recipe as one link, with its time, its difficulty and what it lacks', async () => {
    open('/recipes', { 'GET /recipes': json(LIST) });

    const links = within(await screen.findByRole('list')).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      `/recipes/${ID}`,
      '/recipes/other',
    ]);
    // ES: hours and minutes. The difficulty says what it is to whoever does not see its icon.
    expect(links[0]?.textContent).toContain('Croquetas de jamón');
    expect(within(links[0] as HTMLElement).getByText('4 h 30 min')).toBeDefined();
    expect(within(links[0] as HTMLElement).getByText('Dificultad: Difícil')).toBeDefined();
    expect(links[0]?.textContent).not.toContain('Faltan los pasos');
    expect(links[1]?.textContent).toContain('Faltan los pasos');
    expect(links[1]?.textContent).not.toMatch(/min|Dificultad/);
    expect(screen.getByRole('link', { name: 'Nueva receta' }).getAttribute('href')).toBe(
      '/recipes/new',
    );
    expect(screen.queryByText(/Todavía no has guardado/)).toBeNull();
  });

  it('asks to write the first one when there is none', async () => {
    open('/recipes', { 'GET /recipes': json({ recipes: [], next: null, total: 0 }) });

    expect(await screen.findByText(/Todavía no has guardado ninguna/)).toBeDefined();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('says that they are arriving, and never that there are none before it knows', async () => {
    open('/recipes', { 'GET /recipes': () => new Promise(() => undefined) });

    expect(await screen.findByText(/cargando tus recetas…/)).toBeDefined();
    expect((await title()).textContent).toBe('Mis recetas');
    expect(screen.queryByText(/Todavía no has guardado/)).toBeNull();
  });

  it.each([
    ['the API fails', json({ statusCode: 500, code: 'X' }, 500), false],
    ['there is no network', () => Promise.reject(new TypeError('Failed to fetch')), false],
    ['the answer is outside the contract', json({ recipes: [{}] }), true],
    ['the answer is not JSON', () => Promise.resolve(new Response('<html>')), true],
  ])('says it when %s, and tries again', async (_, answer, isBug) => {
    const answers: Record<string, Answer> = { 'GET /recipes': answer };
    const { requests, reportError } = open('/recipes', answers);

    expect(await screen.findByText(/no hemos podido cargar tus recetas/)).toBeDefined();
    expect(reportError.mock.calls).toEqual(
      isBug ? [[new CodedError(CODES.API_CONTRACT_MISMATCH)]] : [],
    );

    answers['GET /recipes'] = json(LIST);
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('list')).toBeDefined();
    expect(screen.queryByText(/no hemos podido cargar/)).toBeNull();
    expect(requests).toHaveLength(2);
  });

  // T7e: as the public lists do.
  const next = '1798000000000000_6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';
  const FIRST = json({ ...LIST, next, total: 3 });
  const SECOND = json({
    recipes: [{ ...LIST.recipes[1], id: 'third', title: 'Pisto' }],
    next: null,
    total: 3,
  });

  it('brings more on request, with the focus on the first new one', async () => {
    open('/recipes', { 'GET /recipes': FIRST, [`GET /recipes?after=${next}`]: SECOND });

    fireEvent.click(await screen.findByRole('button', { name: 'Ver más' }));

    const added = await screen.findByRole('link', { name: /^Pisto/ });
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(document.activeElement).toBe(added);
    expect(screen.queryByRole('button', { name: 'Ver más' })).toBeNull();
  });

  it('keeps what it has when more could not come, and tries only that again', async () => {
    const answers: Record<string, Answer> = {
      'GET /recipes': FIRST,
      [`GET /recipes?after=${next}`]: json({}, 500),
    };
    const { requests } = open('/recipes', answers);
    fireEvent.click(await screen.findByRole('button', { name: 'Ver más' }));
    expect(await screen.findByText(/no hemos podido cargar las recetas/)).toBeDefined();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);

    answers[`GET /recipes?after=${next}`] = SECOND;
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('link', { name: /^Pisto/ })).toBeDefined();
    expect(requests.filter((one) => one === 'GET /recipes')).toHaveLength(1);
  });

  it('comes back from a recipe with as many as it had, on the one that was opened', async () => {
    const answers = { 'GET /recipes': FIRST, [`GET /recipes?after=${next}`]: SECOND };
    open('/recipes', answers);
    fireEvent.click(await screen.findByRole('button', { name: 'Ver más' }));
    fireEvent.click(await screen.findByRole('link', { name: /^Pisto/ }));
    cleanup();

    open('/recipes', answers);

    const opened = await screen.findByRole('link', { name: /^Pisto/ });
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(document.activeElement).toBe(opened);
  });
});

// D-NOPHOTO: the plate says nothing, and a photo that does not load is told after the title.
describe('the photo of each row of «Mis recetas»', () => {
  it('is an empty plate for a recipe without one', async () => {
    open('/recipes', { 'GET /recipes': json(LIST) });
    const row = await screen.findByRole('link', { name: /^Lentejas de mi abuela/ });

    expect(row.querySelectorAll('img')).toHaveLength(2);
    expect(row.textContent).not.toContain('foto');
  });

  it('is told after the title when it does not load', async () => {
    open('/recipes', { 'GET /recipes': json(LIST) });
    const row = await screen.findByRole('link', { name: /^Croquetas de jamón/ });
    fireEvent.error(row.querySelector('img') as HTMLImageElement);

    expect(
      screen.getByRole('link', {
        name: /^Croquetas de jamón ?No hemos podido cargar la foto\. ?4 h 30 min/,
      }),
    ).toBe(row);
    expect(row.querySelector('img')).toBeNull();
  });
});

describe('the page of a recipe (rc4 and rc5)', () => {
  it('shows a whole recipe', async () => {
    open(`/recipes/${ID}`, { [`GET /recipes/${ID}`]: json(CROQUETAS) });

    expect((await title()).textContent).toBe('Croquetas de jamón');
    for (const text of [
      'Solo la ves tú',
      'Dificultad: Difícil',
      '4 h 30 min en total',
      '1 h 15 min cocinando',
      '6 raciones',
      'Según los ingredientes y lo que declara quien escribió la receta. Cocotta no lo ha verificado.',
    ]) {
      expect(screen.getByText(text)).toBeDefined();
    }
    const chips = within(screen.getByRole('list', { name: 'Contiene' })).getAllByRole('button');
    expect(chips.map(({ textContent }) => textContent)).toEqual(['gluten', 'leche', 'apio']);
    // Nobody described the photo, so it is named after the recipe.
    const photo = screen.getByRole('img', { name: 'Foto de la receta: Croquetas de jamón' });
    expect(photo.getAttribute('src')).toBe('https://photos.test/large.webp');
    expect(screen.getByRole('link', { name: 'Editar' }).getAttribute('href')).toBe(
      `/recipes/${ID}/edit`,
    );
    expect(screen.queryByText(/todavía no tiene pasos/)).toBeNull();
    expect(screen.queryByText(/No quiere decir/)).toBeNull();
  });

  it('reads each ingredient as a sentence, with its quantity in bold and its note', async () => {
    open(`/recipes/${ID}`, { [`GET /recipes/${ID}`]: json(CROQUETAS) });

    const list = await screen.findByRole('list', { name: 'Ingredientes' });
    const items = within(list).getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      '1 l de leche',
      '0,5 tazas de harina de trigotamizada',
      '2 dientes de ajo',
      '1000 huevos',
      'sal al gusto',
      'Pan de mi puebloNo está en la lista de Cocotta',
    ]);
    expect([...list.querySelectorAll('strong')].map((bold) => bold.textContent)).toEqual([
      '1 l',
      '0,5 tazas',
      '2 dientes',
      '1000',
    ]);
  });

  it('numbers the steps', async () => {
    open(`/recipes/${ID}`, { [`GET /recipes/${ID}`]: json(CROQUETAS) });

    const steps = within(await screen.findByRole('list', { name: 'Pasos' })).getAllByRole(
      'listitem',
    );
    expect(steps.map((step) => step.textContent)).toEqual([
      '1Derrite la mantequilla.\n\nRemueve.',
      '2Añade la harina.',
    ]);
  });

  it.each([
    ['says one time once when both are the same', 45, 45, ['45 min en total']],
    ['says only the whole one', null, 45, ['45 min en total']],
    ['says only the one spent cooking', 20, null, ['20 min cocinando']],
  ])('%s', async (_, activeMinutes, totalMinutes, times) => {
    const recipe = { ...CROQUETAS, activeMinutes, totalMinutes };
    open(`/recipes/${ID}`, { [`GET /recipes/${ID}`]: json(recipe) });
    await screen.findByRole('list', { name: 'Pasos' });
    expect(screen.queryAllByText(/ min /).map((time) => time.textContent)).toEqual(times);
  });

  it('uses what the author wrote about the photo', async () => {
    const recipe = { ...CROQUETAS, photoAlt: 'Un plato con croquetas' };
    open(`/recipes/${ID}`, { [`GET /recipes/${ID}`]: json(recipe) });

    expect(await screen.findByRole('img', { name: 'Un plato con croquetas' })).toBeDefined();
  });

  // LEG-3 and ACC-3: that nobody declared an allergen never reads as that there is none.
  it('says what an unfinished recipe lacks, and that nothing declared is not nothing in it', async () => {
    open(`/recipes/${ID}`, { [`GET /recipes/${ID}`]: json(LENTEJAS) });

    expect(await screen.findByText(/esta receta todavía no tiene pasos/)).toBeDefined();
    expect(screen.getByText('Sin foto')).toBeDefined();
    expect(screen.getByText('Sin alérgenos declarados')).toBeDefined();
    expect(screen.getByText('No quiere decir que no lleve ninguno.')).toBeDefined();
    expect(screen.queryByText(/Contiene/)).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Pasos' })).toBeNull();
    expect(screen.queryByText(/min|Dificultad|raci/)).toBeNull();
    expect(screen.getByRole('link', { name: 'Completar la receta' }).getAttribute('href')).toBe(
      `/recipes/${ID}/edit`,
    );
  });

  /** The line that goes with the allergens, whole: its number is in an element of its own. */
  const summary = () => screen.queryByText(/^Puede haber/)?.textContent;

  // D-ALLERGENDOUBT: «Contiene: leche» alone would read as the whole list.
  it('says beside what it declares that there can be more, and why in each ingredient', async () => {
    const recipe: RecipeResponse = {
      ...CROQUETAS,
      ingredients: [
        line({ name: 'leche', linked: true, contains: ['milk'] }),
        line({ name: 'jamón cocido', linked: true, mayContain: ['milk', 'soybeans'] }),
        line({ name: 'pan de mi pueblo' }),
      ],
    };
    open(`/recipes/${ID}`, { [`GET /recipes/${ID}`]: json(recipe) });

    const list = await screen.findByRole('list', { name: 'Ingredientes' });
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      'leche',
      'jamón cocidoMira la etiqueta: puede llevar leche o soja',
      'pan de mi puebloNo está en la lista de Cocotta',
    ]);
    expect(summary()).toBe(
      'Puede haber más alérgenos. 1 ingrediente no está en la lista de Cocotta.',
    );
  });

  it('says «alérgenos», and not «más alérgenos», when nothing is declared', async () => {
    open(`/recipes/${ID}`, { [`GET /recipes/${ID}`]: json(LENTEJAS) });
    await screen.findByText('Sin alérgenos declarados');
    expect(summary()).toBe('Puede haber alérgenos. 1 ingrediente no está en la lista de Cocotta.');
  });

  it('warns of nothing when the list knows every ingredient', async () => {
    const ingredients = [line({ name: 'leche', linked: true, contains: ['milk'] })];
    open(`/recipes/${ID}`, { [`GET /recipes/${ID}`]: json({ ...CROQUETAS, ingredients }) });
    await screen.findByRole('list', { name: 'Contiene' });
    expect(screen.queryByText(/Puede haber|Mira la etiqueta|No está en la lista/)).toBeNull();
  });

  // D-ALLERGENCHIPS: the question that each one answers.
  it('tells which ingredients have the allergen that is pressed', async () => {
    open(`/recipes/${ID}`, { [`GET /recipes/${ID}`]: json(CROQUETAS) });
    const chips = within(await screen.findByRole('list', { name: 'Contiene' }));

    Element.prototype.scrollIntoView = vi.fn();
    fireEvent.click(chips.getByRole('button', { name: 'leche' }));
    expect(screen.getByText(/^Ingredientes con leche:/).textContent).toBe(
      'Ingredientes con leche: leche.',
    );
  });

  // D-INGALLERGENS. Who said each one is in the note of all of them: beside an ingredient, it would read
  // as pointing at a person.
  it('names together the ingredients that the list knows and the ones that it does not', async () => {
    const ingredients = [
      line({ name: 'galletas', linked: true, contains: ['gluten'] }),
      line({ name: 'preparado de la abuela', addedAllergens: ['gluten', 'nuts'] }),
    ];
    const allergens = { status: 'declared', allergens: ['gluten', 'nuts'] };
    open(`/recipes/${ID}`, {
      [`GET /recipes/${ID}`]: json({ ...CROQUETAS, ingredients, allergens }),
    });

    Element.prototype.scrollIntoView = vi.fn();
    fireEvent.click(await screen.findByRole('button', { name: 'gluten' }));
    expect(screen.getByText(/^Ingredientes con gluten:/).textContent).toBe(
      'Ingredientes con gluten: galletas y preparado de la abuela.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'frutos de cáscara' }));
    expect(screen.getByText(/^Ingredientes con frutos de cáscara:/).textContent).toBe(
      'Ingredientes con frutos de cáscara: preparado de la abuela.',
    );
  });

  // What depends on the brand is of the product that each person buys, and never counts against the
  // recipe. But its row always says it, also when another ingredient surely has that allergen: whoever
  // changes the butter has to know that the chocolate may have milk too.
  it('asks to read a label in the row of its ingredient, and nowhere else', async () => {
    const recipe: RecipeResponse = {
      ...CROQUETAS,
      ingredients: [
        line({ name: 'mantequilla', linked: true, contains: ['milk'] }),
        line({ name: 'chocolate negro', linked: true, mayContain: ['milk', 'soybeans'] }),
      ],
      allergens: { status: 'declared', allergens: ['milk'] },
    };
    open(`/recipes/${ID}`, { [`GET /recipes/${ID}`]: json(recipe) });

    Element.prototype.scrollIntoView = vi.fn();
    fireEvent.click(await screen.findByRole('button', { name: 'leche' }));
    expect(screen.getByText(/^Ingredientes con leche:/).textContent).toBe(
      'Ingredientes con leche: mantequilla.',
    );
    expect(screen.getByText('Mira la etiqueta: puede llevar leche o soja')).toBeDefined();
    expect(summary()).toBeUndefined();
  });

  it('says the same of a recipe that never was and of someone else’s', async () => {
    const { reportError } = open('/recipes/other', {
      'GET /recipes/other': json({ statusCode: 404, code: 'RECIPE_NOT_FOUND' }, 404),
      'GET /public/recipes/other': json({ statusCode: 404, code: 'RECIPE_NOT_FOUND' }, 404),
    });

    expect((await title()).textContent).toBe('Receta no disponible');
    expect(screen.getByRole('link', { name: 'Ver otras recetas' }).getAttribute('href')).toBe('/');
    expect(reportError).not.toHaveBeenCalled();
  });

  it('says that it could not load, and tries again', async () => {
    const path = `GET /recipes/${ID}`;
    const answers: Record<string, Answer> = { [path]: json({ statusCode: 500 }, 500) };
    open(`/recipes/${ID}`, answers);
    expect(await screen.findByText(/no hemos podido cargar la receta/)).toBeDefined();

    answers[path] = json(CROQUETAS);
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect((await title()).textContent).toBe('Croquetas de jamón');
  });
});

describe('deleting a recipe (rc6)', () => {
  const read = `GET /recipes/${ID}`;
  const remove = `DELETE /recipes/${ID}`;
  const gone = () => Promise.resolve(new Response(null, { status: 204 }));

  async function askToDelete() {
    fireEvent.click(await screen.findByRole('button', { name: 'Borrar la receta' }));
    return screen.findByRole('alertdialog');
  }
  const confirm = (dialog: HTMLElement) => {
    fireEvent.click(within(dialog).getByRole('button', { name: 'Borrar la receta' }));
  };

  it('asks first, and deletes nothing if the person keeps it', async () => {
    const { requests } = open(`/recipes/${ID}`, { [read]: json(CROQUETAS) });

    const dialog = await askToDelete();
    expect(within(dialog).getByText('¿Borrar «Croquetas de jamón»?')).toBeDefined();
    expect(
      within(dialog).getByText('Se borran la receta y su foto. No se puede deshacer.'),
    ).toBeDefined();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Conservarla' }));

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(requests).toEqual([read, `${read}/collections`, `${read}/marks`]);
  });

  it('does not speak of a photo that the recipe does not have', async () => {
    open(`/recipes/${ID}`, { [read]: json(LENTEJAS) });

    expect(within(await askToDelete()).getByText('No se puede deshacer.')).toBeDefined();
  });

  it.each([
    ['deletes it', gone],
    // Another tab did it first: what the person asked for is done.
    ['finds it already deleted', json({ statusCode: 404, code: 'RECIPE_NOT_FOUND' }, 404)],
  ])('%s, goes to «Mis recetas» and says it once', async (_, answer) => {
    const { location } = open(`/recipes/${ID}`, {
      [read]: json(CROQUETAS),
      [remove]: answer,
      'GET /recipes': json({ recipes: [], next: null, total: 0 }),
    });

    confirm(await askToDelete());

    expect(await screen.findByText(/hemos borrado «Croquetas de jamón»/)).toBeDefined();
    // «Atrás» does not go back to a recipe that is no longer there.
    expect(location.history).toEqual(['/recipes']);

    act(() => {
      location.navigate('/recipes/x');
    });
    act(() => {
      location.navigate('/recipes');
    });
    await screen.findByText(/Todavía no has guardado/);
    expect(screen.queryByText(/hemos borrado/)).toBeNull();
  });

  it('deletes once, and says that it is doing it', async () => {
    let finish: (response: Response) => void = () => undefined;
    const { requests } = open(`/recipes/${ID}`, {
      [read]: json(CROQUETAS),
      [remove]: () => new Promise((resolve) => (finish = resolve)),
      'GET /recipes': json({ recipes: [], next: null, total: 0 }),
    });
    confirm(await askToDelete());

    expect(await screen.findByText(/borrando la receta…/)).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Borrar la receta' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();

    finish(new Response(null, { status: 204 }));
    await screen.findByText(/hemos borrado/);
    expect(requests.filter((request) => request === remove)).toHaveLength(1);
  });

  it.each([
    ['the API fails', json({ statusCode: 503 }, 503), /algo ha fallado por nuestra parte/],
    ['there is no network', () => Promise.reject(new TypeError('x')), /sin conexión/],
    [
      'the account sends too many requests',
      json({ statusCode: 429, code: 'REQUESTS_TOO_FAST' }, 429),
      /vas muy rápido/,
    ],
  ])('keeps the recipe on the page when %s, and says it', async (_, answer, text) => {
    open(`/recipes/${ID}`, { [read]: json(CROQUETAS), [remove]: answer });

    confirm(await askToDelete());

    expect(await screen.findByText(text)).toBeDefined();
    expect((await title()).textContent).toBe('Croquetas de jamón');
    expect(await askToDelete()).toBeDefined();
  });
});
