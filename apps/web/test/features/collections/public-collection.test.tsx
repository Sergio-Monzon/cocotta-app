import type { PublicCollectionResponse, PublicRecipeListResponse } from '@cocotta/contracts';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { CollectionPage } from '../../../src/features/collections/collection-page';
import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession, type SessionIdentity } from '../../../src/shared/session/session';
import { SessionProvider } from '../../../src/shared/session/session-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';
import { fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';
import { DINNERS, json, offline, refusal, type Answer } from './collections-page';

// A collection for whoever did not make it (c11 and c12 of M4, ADR-0019 § 4). Its address is the same one
// as for its owner, who sees their own.

const OWN = 'GET /collections/oven';
const PUBLIC = 'GET /public/collections/oven';
const RECIPES = 'GET /public/recipes?collection=oven';

const OVEN: PublicCollectionResponse = {
  id: 'oven',
  name: 'Para el horno',
  alias: 'marta_cocina',
  description: 'Lo que hago los domingos.',
  recipeCount: 2,
};
const recipe = (id: string, alias: string): PublicRecipeListResponse['recipes'][number] => ({
  id,
  title: `Receta ${id}`,
  alias,
  totalMinutes: 50,
  difficulty: 'easy',
  photo: null,
  allergens: { status: 'declared', allergens: ['gluten', 'milk'] },
  unknownIngredients: 0,
});
const missing = refusal('COLLECTION_NOT_FOUND', 404);
const WELL: Record<string, Answer> = {
  [PUBLIC]: json(OVEN),
  [RECIPES]: json({ recipes: [recipe('1', 'marta_cocina'), recipe('2', 'lucia')], next: null }),
};
const GONE: Record<string, Answer> = {
  [OWN]: missing,
  [PUBLIC]: missing,
  [RECIPES]: json({ recipes: [], next: null }),
};

/** The page at its address, for someone signed in, signed out, or whose session is not known. */
async function open(who: 'in' | 'out' | 'unknown', answers: Record<string, Answer>) {
  const requests: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((request: Request) => {
      const { pathname, search } = new URL(request.url);
      const key = `${request.method} ${pathname}${search}`;
      requests.push(key);
      const answer = answers[key];
      if (answer === undefined) throw new Error(`No answer for ${key}`);
      return answer(request);
    }),
  );
  const identity = fakeIdentity();
  const session = createSession(() =>
    who === 'unknown'
      ? new Promise<SessionIdentity>(() => undefined)
      : Promise.resolve(identity.auth),
  );
  const reportError = vi.fn<ReportHandledError>();
  const { hook } = memoryLocation({ path: '/collections/oven' });
  render(
    <AppIntlProvider>
      <SessionProvider session={session}>
        <Router hook={hook}>
          <ScreenFocus>
            <Route path="/collections/:id">
              {({ id }) => (
                <CollectionPage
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
const announced = () => screen.queryAllByRole('status').map((one) => one.textContent);

describe('a collection for whoever did not make it', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  it('shows it without a session, and asks for nothing of an account', async () => {
    const { requests } = await open('out', WELL);

    expect(await title()).toBe('Para el horno');
    expect(screen.getByText('Colección de')).toBeDefined();
    const [owner] = screen.getAllByRole('link', { name: '@marta_cocina' });
    expect(owner?.getAttribute('href')).toBe('/@marta_cocina');
    expect(screen.getByText('Lo que hago los domingos.')).toBeDefined();
    expect(screen.getByText('2 recetas')).toBeDefined();
    const cards = within(screen.getByRole('list')).getAllByRole('link');
    expect(cards.map((card) => card.getAttribute('href'))).toEqual(['/recipes/1', '/recipes/2']);
    // Each one says who published it, who may be someone else.
    expect(cards[1]?.textContent).toContain('@lucia');
    expect(requests.sort()).toEqual([PUBLIC, RECIPES]);
    expect(announced()).toContain('Para el horno');
  });

  it('shows it to someone else who is signed in', async () => {
    const { requests } = await open('in', { ...WELL, [OWN]: missing });

    expect(await title()).toBe('Para el horno');
    expect(screen.queryByRole('link', { name: 'Editar la colección' })).toBeNull();
    expect(requests[0]).toBe(OWN);
  });

  it('shows their own to its owner, and asks for nothing public', async () => {
    const { requests } = await open('in', { [OWN]: json(DINNERS) });

    expect(await title()).toBe('Cenas rápidas');
    expect(screen.getByRole('link', { name: 'Editar la colección' })).toBeDefined();
    expect(requests).toEqual([OWN]);
  });

  it('shows nothing until it knows the session', async () => {
    const { requests } = await open('unknown', WELL);

    expect(screen.queryByRole('heading')).toBeNull();
    expect(requests).toEqual([]);
  });

  it('says that there is nothing to show when none of its recipes is public', async () => {
    await open('out', {
      ...WELL,
      [PUBLIC]: json({ ...OVEN, description: '', recipeCount: 0 }),
      [RECIPES]: json({ recipes: [], next: null }),
    });

    expect(await title()).toBe('Para el horno');
    expect(screen.getByText('Ahora mismo no hay recetas que mostrar.')).toBeDefined();
    expect(screen.queryByText('0 recetas')).toBeNull();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('brings more on request', async () => {
    const next = '1798000000000000_6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';
    await open('out', {
      ...WELL,
      [RECIPES]: json({ recipes: [recipe('1', 'lucia')], next }),
      [`${RECIPES}&after=${next}`]: json({ recipes: [recipe('3', 'lucia')], next: null }),
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Ver más' }));

    const added = await screen.findByRole('link', { name: /^Receta 3/ });
    expect(document.activeElement).toBe(added);
  });

  // c12: it is private, it was deleted or it never was.
  it('says that it is not available, and offers signing in, because it may be theirs', async () => {
    await open('out', GONE);

    expect(await title()).toBe('Colección no disponible');
    expect(
      screen.getByText(
        'Puede que la hayan borrado o que ya no sea pública. Si es tuya, inicia sesión para verla.',
      ),
    ).toBeDefined();
    expect(screen.getByRole('link', { name: 'Iniciar sesión' }).getAttribute('href')).toBe(
      '/sign-in?next=%2Fcollections%2Foven',
    );
    expect(screen.getByRole('link', { name: 'Ver otras recetas' }).getAttribute('href')).toBe('/');
    expect(announced()).toContain('Colección no disponible');
  });

  it('does not offer it to whoever is signed in', async () => {
    await open('in', GONE);

    expect(await title()).toBe('Colección no disponible');
    expect(screen.getByText('Puede que la hayan borrado o que ya no sea pública.')).toBeDefined();
    expect(screen.queryByRole('link', { name: 'Iniciar sesión' })).toBeNull();
    expect(announced()).toContain('Colección no disponible');
  });

  it('says that it could not load, and tries again', async () => {
    const answers = { ...WELL, [PUBLIC]: offline };
    const { reportError } = await open('out', answers);
    expect(await screen.findByText(/no hemos podido cargar la colección/)).toBeDefined();

    answers[PUBLIC] = json(OVEN);
    const again = screen.getByRole('button', { name: 'Reintentar' });
    again.focus();
    fireEvent.click(again);
    expect(document.activeElement).toBe(again);

    expect(await title()).toBe('Para el horno');
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
    expect(reportError).not.toHaveBeenCalled();
  });

  it('asks again for its recipes too, when nothing could load', async () => {
    const answers = { ...WELL, [PUBLIC]: offline, [RECIPES]: offline };
    await open('out', answers);
    await screen.findByText(/no hemos podido cargar la colección/);

    Object.assign(answers, WELL);
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('link', { name: /^Receta 1/ })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull();
  });

  it('reports an answer outside the contract, and nothing of it', async () => {
    const { reportError } = await open('out', { ...WELL, [PUBLIC]: json({ name: 7 }) });

    expect(await screen.findByText(/no hemos podido cargar la colección/)).toBeDefined();
    expect(reportError).toHaveBeenCalledExactlyOnceWith(
      new CodedError(CODES.API_CONTRACT_MISMATCH),
    );
  });
});
