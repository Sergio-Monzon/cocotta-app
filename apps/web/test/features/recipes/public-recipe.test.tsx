import type { PublicRecipeResponse, RecipeResponse } from '@cocotta/contracts';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { RecipePage } from '../../../src/features/recipes/recipe-page';
import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession, type SessionIdentity } from '../../../src/shared/session/session';
import { SessionProvider } from '../../../src/shared/session/session-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';
import { fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

// The page of a recipe for whoever did not write it (r1 to r3 of M4, ADR-0018 § 7). Its address is the
// same one as for its author, who sees their own.

const ID = '6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';
const OWN = `GET /recipes/${ID}`;
const PUBLIC = `GET /public/recipes/${ID}`;
const COLLECTIONS = `GET /recipes/${ID}/collections`;
const MARKS = `GET /recipes/${ID}/marks`;

const line = {
  name: 'quinoa',
  quantity: 200,
  unit: 'g',
  note: '',
  linked: true,
  contains: [],
  mayContain: [],
  addedAllergens: [],
} satisfies PublicRecipeResponse['ingredients'][number];

const SHARED = {
  id: ID,
  title: 'Pollo con quinoa y brócoli',
  steps: ['Lava la quinoa.'],
  servings: 2,
  activeMinutes: 15,
  totalMinutes: 25,
  difficulty: 'easy',
  photoAlt: '',
  photo: null,
  ingredients: [line, { ...line, name: 'salsa de soja', contains: ['soybeans', 'gluten'] }],
  allergens: { status: 'declared', allergens: ['gluten', 'soybeans'] },
} satisfies Omit<PublicRecipeResponse, 'alias' | 'avatar'>;
const POLLO: PublicRecipeResponse = {
  ...SHARED,
  alias: 'dani_fogones',
  avatar: { kind: 'initial' },
};
const MINE: RecipeResponse = { ...SHARED, published: true };

type Answer = () => Promise<Response>;
const json =
  (body: unknown, status = 200): Answer =>
  () =>
    Promise.resolve(Response.json(body, { status }));
const missing = json({ statusCode: 404, code: 'RECIPE_NOT_FOUND' }, 404);

/** The page at its address, for someone `signed in`, signed out, or whose session is not known. */
async function open(who: 'in' | 'out' | 'unknown', answers: Record<string, Answer>) {
  const requests: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((request: Request) => {
      const key = `${request.method} ${new URL(request.url).pathname}`;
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
  const reportError = vi.fn<ReportHandledError>();
  const { hook } = memoryLocation({ path: `/recipes/${ID}` });
  render(
    <AppIntlProvider>
      <SessionProvider session={session}>
        <Router hook={hook}>
          <ScreenFocus>
            <Route path="/recipes/:id">
              {({ id }) => (
                <RecipePage
                  id={id}
                  client={createApiClient('http://api.test', session)}
                  reportError={reportError}
                />
              )}
            </Route>
          </ScreenFocus>
        </Router>
      </SessionProvider>
    </AppIntlProvider>,
  );
  await act(settle);
  if (who !== 'unknown') {
    act(() => {
      identity.emit(who === 'in' ? fakeUser({ emailVerified: true }) : null);
    });
    await act(settle);
  }
  return { requests, reportError };
}

const title = async () => (await screen.findByRole('heading', { level: 1 })).textContent;

describe('the page of a recipe for whoever did not write it', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  it('shows it whole without a session, and asks for nothing of an account', async () => {
    const { requests } = await open('out', { [PUBLIC]: json(POLLO) });

    expect(await title()).toBe('Pollo con quinoa y brócoli');
    expect(screen.getByText('25 min en total')).toBeDefined();
    const ingredients = screen.getByRole('list', { name: 'Ingredientes' });
    expect(within(ingredients).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('Lava la quinoa.')).toBeDefined();
    expect(screen.getByRole('button', { name: 'gluten' })).toBeDefined();
    expect(requests).toEqual([PUBLIC]);
  });

  it('says who published it, with the way to their profile', async () => {
    await open('out', { [PUBLIC]: json(POLLO) });

    const author = await screen.findByRole('link', { name: '@dani_fogones' });
    expect(author.getAttribute('href')).toBe('/@dani_fogones');
    // Only for the eye: the alias beside it says the same.
    expect(screen.getByText('D').closest('[aria-hidden="true"]')).not.toBeNull();
  });

  // a6 of M4
  it('shows the image that they chose', async () => {
    const photo = 'https://p.example/dani';
    await open('out', { [PUBLIC]: json({ ...POLLO, avatar: { kind: 'photo', photo } }) });

    await screen.findByRole('link', { name: '@dani_fogones' });
    expect(document.querySelector('[aria-hidden="true"] > img')?.getAttribute('src')).toBe(photo);
  });

  // c4
  it('offers signing in to keep it, and coming back to it', async () => {
    await open('out', { [PUBLIC]: json(POLLO) });

    const keep = await screen.findByRole('link', { name: 'Guardar en una colección' });
    expect(keep.getAttribute('href')).toBe(`/sign-in?next=%2Frecipes%2F${ID}`);
  });

  it.each([
    ['whoever did not write it', { [OWN]: missing, [PUBLIC]: json(POLLO) }],
    ['its author', { [OWN]: json(MINE) }],
  ] as const)('offers keeping it after its allergens, to %s', async (_who, answers) => {
    await open('in', { ...answers, [COLLECTIONS]: json({ collections: [] }) });
    const keep = await screen.findByRole('button', { name: 'Guardar en una colección' });
    const note = screen.getByText(/Cocotta no lo ha verificado/);
    const ingredients = screen.getByRole('heading', { name: 'Ingredientes' });
    expect(note.compareDocumentPosition(keep)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(keep.compareDocumentPosition(ingredients)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  // f10 of M5
  it('offers signing in to mark it as cooked, and coming back to it', async () => {
    await open('out', { [PUBLIC]: json(POLLO) });

    const mark = await screen.findByRole('link', { name: 'Marcar como cocinada' });
    expect(mark.getAttribute('href')).toBe(`/sign-in?next=%2Frecipes%2F${ID}`);
  });

  // f2 and f8 of M5
  it.each([
    ['whoever did not write it', { [OWN]: missing, [PUBLIC]: json(POLLO) }],
    ['its author', { [OWN]: json({ ...MINE, published: false }) }],
  ] as const)('offers marking it as cooked after its last step, to %s', async (_who, answers) => {
    await open('in', { ...answers, [MARKS]: json({ day: null }) });
    const mark = await screen.findByRole('button', { name: 'Marcar como cocinada' });
    const step = screen.getByText('Lava la quinoa.');
    expect(step.compareDocumentPosition(mark)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    const edit = screen.queryByRole('link', { name: 'Editar' });
    if (edit !== null) {
      expect(mark.compareDocumentPosition(edit)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    }
  });

  it('offers it after the ingredients in a recipe without steps', async () => {
    await open('in', { [OWN]: json({ ...MINE, steps: [], published: false }) });
    const mark = await screen.findByRole('button', { name: 'Marcar como cocinada' });
    const ingredients = screen.getByRole('heading', { name: 'Ingredientes' });
    expect(ingredients.compareDocumentPosition(mark)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('names a deleted account, without a way to a profile that is no longer there', async () => {
    await open('out', { [PUBLIC]: json({ ...POLLO, alias: null, avatar: null }) });

    expect(await screen.findByText('Usuario eliminado')).toBeDefined();
    expect(screen.queryByRole('link', { name: /@/ })).toBeNull();
  });

  it('offers nothing that only its author can do', async () => {
    await open('out', { [PUBLIC]: json(POLLO) });
    await title();

    for (const name of ['Editar', 'Copiar el enlace', 'Volver a privada', 'Borrar la receta']) {
      expect(screen.queryByRole('link', { name })).toBeNull();
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
    expect(screen.queryByText(/La ve cualquiera|La puede ver cualquiera/)).toBeNull();
  });

  // r3
  it('says that there can be more allergens when Cocotta does not know an ingredient', async () => {
    const bread = { ...line, name: 'pan de mi pueblo', linked: false };
    await open('out', { [PUBLIC]: json({ ...POLLO, ingredients: [...POLLO.ingredients, bread] }) });

    await title();
    expect(screen.getByText(/Puede haber más alérgenos/).textContent).toContain('1 ingrediente');
  });

  it('says that whoever published it declared none', async () => {
    await open('out', {
      [PUBLIC]: json({ ...POLLO, ingredients: [line], allergens: { status: 'not_declared' } }),
    });

    await title();
    expect(screen.getByText('Sin alérgenos declarados por quien publicó la receta')).toBeDefined();
  });

  it('shows their own to its author, and asks for no other', async () => {
    const author = await open('in', { [OWN]: json(MINE) });
    expect(await screen.findByRole('link', { name: 'Editar' })).toBeDefined();
    expect(author.requests).toEqual([OWN, COLLECTIONS, MARKS]);
  });

  it('shows the public one to someone signed in who did not write it', async () => {
    const { requests } = await open('in', { [OWN]: missing, [PUBLIC]: json(POLLO) });

    expect(await screen.findByRole('link', { name: '@dani_fogones' })).toBeDefined();
    expect(requests).toEqual([OWN, PUBLIC, COLLECTIONS, MARKS]);
  });

  it('waits to know the session, so that its author never sees it change', async () => {
    const { requests } = await open('unknown', {});

    expect(screen.queryByRole('heading')).toBeNull();
    expect(requests).toEqual([]);
  });

  // r2: a private one, a deleted one and one that never was.
  it.each(['out', 'in'] as const)('says that it is not there, signed %s', async (who) => {
    const { reportError } = await open(who, { [OWN]: missing, [PUBLIC]: missing });

    expect(await title()).toBe('Receta no disponible');
    expect(screen.getByText(/^Puede que la hayan borrado o que ya no sea pública\./)).toBeDefined();
    expect(screen.getByRole('link', { name: 'Ver otras recetas' }).getAttribute('href')).toBe('/');
    expect(reportError).not.toHaveBeenCalled();
  });

  // It may be their own private one, and their session have ended.
  it('offers signing in and coming back first, only without a session', async () => {
    await open('out', { [PUBLIC]: missing });
    await title();
    expect(
      screen.getByText(
        'Puede que la hayan borrado o que ya no sea pública. Si es tuya, inicia sesión para verla.',
      ),
    ).toBeDefined();
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Iniciar sesión',
      'Ver otras recetas',
    ]);
    expect(screen.getByRole('link', { name: 'Iniciar sesión' }).getAttribute('href')).toBe(
      `/sign-in?next=%2Frecipes%2F${ID}`,
    );
  });

  it('does not offer signing in to someone signed in', async () => {
    await open('in', { [OWN]: missing, [PUBLIC]: missing });
    await title();
    expect(screen.queryByRole('link', { name: 'Iniciar sesión' })).toBeNull();
  });

  // WCAG 4.1.3: the first load does not move the focus, so nothing else says that the wait is over.
  it.each([
    ['Receta no disponible', missing],
    ['Pollo con quinoa y brócoli', json(POLLO)],
  ])('says what came of the first load: %s', async (heard, answer) => {
    let arrive: () => void = () => undefined;
    await open('out', {
      [PUBLIC]: () => new Promise((resolve) => (arrive = () => void answer().then(resolve))),
    });
    // The region was there, empty, before it had anything to say.
    const region = screen.getAllByRole('status').find((one) => one.textContent === '');

    arrive();
    await act(settle);

    expect(region?.isConnected).toBe(true);
    expect(region?.textContent).toBe(heard);
  });

  it('says that it could not load, and tries again', async () => {
    const answers: Record<string, Answer> = { [PUBLIC]: () => Promise.reject(new TypeError()) };
    await open('out', answers);
    expect(await screen.findByText(/no hemos podido cargar la receta/)).toBeDefined();

    answers[PUBLIC] = json(POLLO);
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await title()).toBe('Pollo con quinoa y brócoli');
  });

  it('reports an answer outside the contract, and nothing of the recipe', async () => {
    const { reportError } = await open('out', { [PUBLIC]: json({ ...POLLO, steps: 'gluten' }) });

    expect(await screen.findByText(/no hemos podido cargar la receta/)).toBeDefined();
    expect(reportError).toHaveBeenCalledExactlyOnceWith(
      new CodedError(CODES.API_CONTRACT_MISMATCH),
    );
  });
});
