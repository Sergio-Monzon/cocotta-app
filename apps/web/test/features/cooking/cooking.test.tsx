import type { PublicRecipeResponse, RecipeResponse } from '@cocotta/contracts';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { App } from '../../../src/app/app';
import { createApiClient } from '../../../src/shared/api/client';
import { createSession } from '../../../src/shared/session/session';
import { FAKE_UID, fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

// «Cocinar ahora» (S3 and S8 of M5): one step on each screen, and the screen at the end. It opens from
// the page of a recipe, one's own or a public one, in the whole app, because it has its own header.

const ID = '6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';
const RECIPE = `/recipes/${ID}`;
const COOK = `${RECIPE}/cook`;
const DONE = `${COOK}/done`;
const OWN = `GET ${RECIPE}`;
const PUBLIC = `GET /public${RECIPE}`;

const STEPS = ['Lava la quinoa.', 'Cuécela 15 minutos.', 'Sirve con el pollo.'];
const SHARED = {
  id: ID,
  title: 'Pollo con quinoa',
  steps: STEPS,
  servings: 2,
  activeMinutes: 15,
  totalMinutes: 25,
  difficulty: 'easy',
  photoAlt: '',
  photo: null,
  ingredients: [
    {
      name: 'quinoa',
      quantity: 200,
      unit: 'g',
      note: '',
      linked: true,
      contains: [],
      mayContain: [],
      addedAllergens: [],
    },
  ],
  allergens: { status: 'declared', allergens: ['gluten'] },
} satisfies Omit<PublicRecipeResponse, 'alias' | 'avatar'>;
const THEIRS: PublicRecipeResponse = {
  ...SHARED,
  alias: 'dani_fogones',
  avatar: { kind: 'initial' },
};
const MINE: RecipeResponse = { ...SHARED, title: 'Mi pollo', published: false };

type Answer = () => Promise<Response>;
const json =
  (body: unknown, status = 200): Answer =>
  () =>
    Promise.resolve(Response.json(body, { status }));
const missing = json({ statusCode: 404, code: 'RECIPE_NOT_FOUND' }, 404);

/** The app at `path`, for someone signed `in` or `out`. What the test does not answer never arrives. */
async function open(
  path: string,
  answers: Record<string, Answer> = { [PUBLIC]: json(THEIRS) },
  who: 'in' | 'out' = 'out',
  state: unknown = null,
) {
  const requests: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((request: Request) => {
      const key = `${request.method} ${new URL(request.url).pathname}`;
      requests.push(key);
      return answers[key]?.() ?? new Promise<Response>(() => undefined);
    }),
  );
  // The same address is the same page again, as when it loads once more.
  if (window.location.pathname === path) window.history.replaceState(state, '', path);
  else window.history.pushState(state, '', path);
  const identity = fakeIdentity();
  const session = createSession(() => Promise.resolve(identity.auth));
  render(<App apiClient={createApiClient('http://api.test', session)} session={session} />);
  await act(settle);
  act(() => {
    identity.emit(who === 'in' ? fakeUser({ emailVerified: true }) : null);
  });
  await act(settle);
  return { requests };
}

/** The window, which jsdom does not measure. */
let size = { lying: false, wide: false };
const matchMedia = (query: string) => ({
  matches: query.includes('landscape') ? size.lying : size.wide,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
});
const scrollTo = vi.fn();
/** Says whether the end of the step is in sight, as a browser does and jsdom does not. */
let endInSight: (inSight: boolean) => void = () => undefined;
class FakeObserver {
  constructor(say: (entries: { isIntersecting: boolean }[]) => void) {
    endInSight = (isIntersecting) => {
      say([{ isIntersecting }]);
    };
  }
  observe() {}
  disconnect() {}
}
const title = () => screen.findByRole('heading', { level: 1 });
const press = (name: string) => {
  const button = screen.getByRole('button', { name });
  // As a browser does with a key or a finger, and `click` alone does not.
  button.focus();
  fireEvent.click(button);
  return button;
};

const MARKS = `GET ${RECIPE}/marks`;
const MARK = `POST ${RECIPE}/marks`;
const TODAY = '2027-01-01';
const unmarked = json({ day: null });
const marked = json({ day: TODAY });
const added = json({ day: TODAY, level: null }, 201);

/** What the title says after itself to whoever does not see the screen. */
const described = (heading: HTMLElement) =>
  (heading.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent)
    .join(' ');
/** Only the clock, so that the answers arrive on their own. */
const stopClock = () => vi.useFakeTimers({ toFake: ['performance'] });
/** Until the buttons of the end answer: they ignore the second tap of a double one. */
const settled = () => vi.advanceTimersByTime(500);

/** From the page of the recipe to its first step, as a person does. */
async function start(answers?: Record<string, Answer>, who?: 'in' | 'out') {
  const opened = await open(RECIPE, answers, who);
  fireEvent.click(await screen.findByRole('link', { name: 'Cocinar ahora' }));
  await screen.findByRole('heading', { level: 1, name: 'Paso 1 de 3' });
  return opened;
}

describe('«Cocinar ahora»', () => {
  // The screens that load apart, so that no test waits for them.
  beforeAll(async () => {
    await Promise.all([
      import('../../../src/features/recipes/recipe-page'),
      import('../../../src/features/cooking/cook-page'),
    ]);
  });

  beforeEach(() => {
    window.cocottaAccessibility = {
      read: () => ({ theme: 'system', contrast: 'system', motion: 'system', textScale: 1 }),
      save: (choices) => choices,
      subscribe: () => () => undefined,
      pendingAccount: () => null,
      markPending: () => undefined,
      clearPending: () => undefined,
    };
    scrollTo.mockClear();
    size = { lying: false, wide: false };
    vi.stubGlobal('matchMedia', matchMedia);
    vi.stubGlobal('scrollTo', scrollTo);
    Element.prototype.scrollIntoView = vi.fn();
    vi.stubGlobal('IntersectionObserver', FakeObserver);
  });

  afterEach(() => {
    // Before what it reads goes away.
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    delete window.cocottaAccessibility;
    window.history.replaceState(null, '', '/');
    sessionStorage.clear();
    delete document.documentElement.dataset.textScale;
    document.documentElement.removeAttribute('style');
  });

  describe('on the page of the recipe', () => {
    it.each([
      ['whoever did not write it', 'out', { [PUBLIC]: json(THEIRS) }],
      ['its author', 'in', { [OWN]: json(MINE) }],
    ] as const)(
      'comes after the allergens and before keeping it, for %s',
      async (_, who, answers) => {
        await open(RECIPE, answers, who);

        const cook = await screen.findByRole('link', { name: 'Cocinar ahora' });
        expect(cook.getAttribute('href')).toBe(COOK);
        const note = screen.getByText(/Cocotta no lo ha verificado/);
        expect(note.compareDocumentPosition(cook)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        const keep = screen.getByRole(who === 'in' ? 'button' : 'link', {
          name: 'Guardar en una colección',
        });
        expect(cook.compareDocumentPosition(keep)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      },
    );

    it('is not there while the recipe has no steps', async () => {
      await open(RECIPE, { [OWN]: json({ ...MINE, steps: [] }) }, 'in');

      await screen.findByRole('heading', { level: 1, name: 'Mi pollo' });
      expect(screen.queryByRole('link', { name: 'Cocinar ahora' })).toBeNull();
    });
  });

  describe('on a step', () => {
    it('shows that step alone, and its title takes the focus and says it', async () => {
      await start();

      const heading = await title();
      expect(document.activeElement).toBe(heading);
      const described = heading.getAttribute('aria-describedby') ?? '';
      expect(document.getElementById(described)?.textContent).toBe('Lava la quinoa.');
      expect(screen.queryByText('Cuécela 15 minutos.')).toBeNull();
      expect(document.title).toBe('Paso 1 de 3: Pollo con quinoa · Cocotta');
    });

    it('has its own header, and no tab bar', async () => {
      await start();

      expect(screen.queryByRole('link', { name: 'Cocotta' })).toBeNull();
      expect(screen.queryByRole('navigation', { name: 'Principal' })).toBeNull();
      expect(screen.getByRole('button', { name: 'Salir' })).toBeDefined();
    });

    // ACC-4: moving to another step says its number and what it says, and the focus stays.
    it('goes to the next one, says it, and leaves the focus where it was', async () => {
      await start();
      scrollTo.mockClear();

      const next = press('Siguiente');

      expect((await title()).textContent).toBe('Paso 2 de 3');
      expect(document.activeElement).toBe(next);
      expect(screen.getByRole('status').textContent).toBe('Paso 2 de 3. Cuécela 15 minutos.');
      expect(scrollTo).toHaveBeenCalledWith(0, 0);
    });

    // Safari gives a button no focus when it is pressed, and the title would keep it.
    it('says the next one also in a browser that gives no focus to what is pressed', async () => {
      await start();
      const next = screen.getByRole('button', { name: 'Siguiente' });

      fireEvent.click(next);

      expect(screen.getByRole('status').textContent).toBe('Paso 2 de 3. Cuécela 15 minutos.');
      expect(document.activeElement).toBe(next);
    });

    it('has no «Atrás» on the first one, and going back to it gives the focus to its title', async () => {
      await start();
      expect(screen.queryByRole('button', { name: 'Atrás' })).toBeNull();
      press('Siguiente');

      press('Atrás');

      const heading = await title();
      expect(heading.textContent).toBe('Paso 1 de 3');
      expect(document.activeElement).toBe(heading);
      // The title already says it.
      expect(screen.getByRole('status').textContent).toBe('');

      // The same step again is said again.
      press('Siguiente');
      expect(screen.getByRole('status').textContent).toBe('Paso 2 de 3. Cuécela 15 minutos.');
    });

    it('says «Terminar» on the last one, in the place of «Siguiente»', async () => {
      await start();
      const next = press('Siguiente');
      press('Siguiente');

      expect(screen.getByRole('button', { name: 'Terminar' })).toBe(next);
      expect(screen.queryByRole('button', { name: 'Siguiente' })).toBeNull();
    });

    it('is one entry of the history, whichever the step, so that «Salir» goes to the recipe', async () => {
      await start();
      const entries = window.history.length;
      press('Siguiente');
      expect(window.history.length).toBe(entries);

      press('Salir');

      await screen.findByRole('heading', { level: 1, name: 'Pollo con quinoa' });
      expect(window.location.pathname).toBe(RECIPE);
    });

    it('stays on its step when the page loads again', async () => {
      await open(COOK, undefined, 'out', { cocotta: 'cook-from-recipe', step: 1 });

      expect((await title()).textContent).toBe('Paso 2 de 3');
      // The first load leaves the focus alone (ADR-0012), so the step is announced.
      expect(screen.getByRole('status').textContent).toBe('Paso 2 de 3. Cuécela 15 minutos.');
    });

    it.each([
      [99, 'Paso 3 de 3'],
      [-1, 'Paso 1 de 3'],
      [0.5, 'Paso 1 de 3'],
      ['2', 'Paso 1 de 3'],
    ])('with a step that is not one, %s, shows %s', async (step, shown) => {
      await open(COOK, undefined, 'out', { cocotta: 'cook-from-recipe', step });

      expect((await title()).textContent).toBe(shown);
    });

    it('opens the one sheet of accessibility from «Aa», and takes the focus back', async () => {
      await start();

      const button = press('Accesibilidad');
      expect(button.textContent).toBe('Aa');
      const sheet = screen.getByRole('dialog', { name: 'Accesibilidad' });
      fireEvent.click(within(sheet).getByRole('button', { name: 'Cerrar' }));

      await waitFor(() => {
        expect(document.activeElement).toBe(button);
      });
      expect((await title()).textContent).toBe('Paso 1 de 3');
    });
  });

  describe('with many steps or a long one', () => {
    const marks = () =>
      document.querySelectorAll('main [aria-hidden="true"]:not(svg) > span').length;
    const recipeOf = (steps: number) => ({
      [PUBLIC]: json({ ...THEIRS, steps: Array.from({ length: steps }, () => 'Remueve.') }),
    });

    it('has a mark for each step up to 20, and one bar with more', async () => {
      await open(COOK, recipeOf(20));
      expect(marks()).toBe(20);
      cleanup();

      await open(COOK, recipeOf(21));
      expect(marks()).toBe(2);
      cleanup();

      await open(COOK, recipeOf(21), 'out', { step: 20 });
      expect(marks()).toBe(1);
    });

    it('says that there is more of the step under the buttons, until it is in sight', async () => {
      await open(COOK);
      const foot = screen.getByRole('button', { name: 'Siguiente' }).parentElement;

      act(() => {
        endInSight(false);
      });
      expect(foot?.dataset.more).toBe('true');
      act(() => {
        endInSight(true);
      });
      expect(foot?.dataset.more).toBe('false');
    });
  });

  /** To the end, as a person does, and until its buttons answer. */
  async function finish(answers?: Record<string, Answer>, who?: 'in' | 'out') {
    const opened = await start(answers, who);
    stopClock();
    press('Siguiente');
    press('Siguiente');
    press('Terminar');
    const heading = await screen.findByRole('heading', { level: 1, name: 'Has terminado' });
    await act(settle);
    settled();
    return { ...opened, heading };
  }

  describe('at the end', () => {
    it('says so at its own address, and its title takes the focus and says of what', async () => {
      const { heading } = await finish();

      expect(window.location.pathname).toBe(DONE);
      expect(document.activeElement).toBe(heading);
      expect(described(heading)).toMatch(/^Pollo con quinoa/);
      expect(document.title).toBe('Has terminado: Pollo con quinoa · Cocotta');
      // The cocotte is there for the eye alone.
      expect(
        document.querySelector('svg[viewBox="0 0 200 200"]')?.getAttribute('aria-hidden'),
      ).toBe('true');
      expect(screen.queryByRole('button', { name: /Terminar|Siguiente/ })).toBeNull();
    });

    it('goes back to the last step', async () => {
      await finish();

      press('Atrás, al último paso');

      expect(await screen.findByRole('heading', { level: 1, name: 'Paso 3 de 3' })).toBeDefined();
      expect(window.location.pathname).toBe(COOK);
    });

    it('goes to the recipe, with nothing of the cooking left behind it', async () => {
      await finish();

      press('Volver a la receta');

      await screen.findByRole('heading', { level: 1, name: 'Pollo con quinoa' });
      expect(window.location.pathname).toBe(RECIPE);
      // Its own entry, as it was before cooking, and not another one in the place of the end.
      expect(window.history.state).toBeNull();
    });
  });

  // S8 of M5: whoever is signed in marks the recipe where they end it.
  describe('marking it at the end', () => {
    const button = () => screen.queryByRole('button', { name: 'Marcar como cocinada' });
    const back = () => screen.queryByRole('button', { name: 'Atrás, al último paso' });
    const ALREADY = 'Esta receta ya se ha marcado hoy como cocinada.';
    const theirs = { [OWN]: missing, [PUBLIC]: json(THEIRS), [MARKS]: unmarked };
    const pressMark = async () => {
      press('Marcar como cocinada');
      await act(settle);
    };

    // u2
    it('offers it before going back to the recipe, and knows already whether it is marked', async () => {
      const { requests } = await finish(theirs, 'in');

      expect(button()).not.toBeNull();
      expect(back()).not.toBeNull();
      // Asked when the cooking starts, so that the end does not change in front of the person.
      expect(requests.indexOf(MARKS)).toBeLessThan(requests.lastIndexOf(MARKS));
    });

    it.each([
      ['beside «Atrás», where «Terminar» was', {}, 1, 'beside'],
      ['beside «Atrás» too with the largest text', {}, 2, 'beside'],
      ['beside «Marcar» with the phone lying down', { lying: true }, 1, 'over'],
      ['there too with the largest text, if it fits', { lying: true, wide: true }, 2, 'over'],
      ['beside «Atrás» if it does not', { lying: true }, 2, 'beside'],
    ])('has «Volver a la receta» %s, as the keyboard goes', async (_, window, scale, place) => {
      size = { ...size, ...window };
      if (scale === 2) document.documentElement.dataset.textScale = 'compact';
      await finish(theirs, 'in');

      expect(screen.getAllByRole('button').map((one) => one.textContent)).toEqual(
        place === 'beside'
          ? ['Marcar como cocinada', 'Atrás', 'Volver a la receta']
          : ['Marcar como cocinada', 'Volver a la receta', 'Atrás'],
      );
    });

    it.each([
      ['over the buttons', false, Node.DOCUMENT_POSITION_PRECEDING],
      ['under them with the phone lying down', true, Node.DOCUMENT_POSITION_FOLLOWING],
    ])('says what happens %s, and goes to the foot of the page', async (_, lying, position) => {
      size = { lying, wide: true };
      const offline = () => Promise.reject(new TypeError('Failed to fetch'));
      await finish({ ...theirs, [MARK]: offline }, 'in');
      scrollTo.mockClear();

      await pressMark();

      expect(button()?.compareDocumentPosition(screen.getByRole('alert'))).toBe(position);
      expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    });

    // u9
    it('asks whoever is signed out to sign in, and brings them back to the end', async () => {
      const { requests, heading } = await finish();

      const link = screen.getByRole('link', { name: 'Marcar como cocinada' });
      expect(link.getAttribute('href')).toBe(`/sign-in?next=${encodeURIComponent(DONE)}`);
      expect(described(heading)).toBe('Pollo con quinoa Para marcar la receta, inicia sesión.');
      expect(requests).not.toContain(MARKS);
    });

    // u8
    it('says that it is already marked today, and only offers going back to the recipe', async () => {
      const { heading } = await finish({ ...theirs, [MARKS]: marked }, 'in');

      expect(screen.getByText(ALREADY)).toBeDefined();
      expect(described(heading)).toBe(`Pollo con quinoa ${ALREADY}`);
      expect(button()).toBeNull();
      expect(back()).toBeNull();
      // The one of the phone still goes to the last step.
      act(() => {
        window.history.back();
      });
      expect(await screen.findByRole('heading', { level: 1, name: 'Paso 3 de 3' })).toBeDefined();
    });

    it('keeps its place empty until it knows, and then says what there is', async () => {
      let answer: () => void = () => undefined;
      await open(
        DONE,
        {
          ...theirs,
          [MARKS]: () => new Promise((resolve) => (answer = () => void marked().then(resolve))),
        },
        'in',
      );
      await title();
      expect(button()).toBeNull();
      const heard = () => screen.getAllByRole('status').map((one) => one.textContent);
      expect(heard().join('')).toBe('');

      answer();
      await act(settle);

      expect(heard()).toContain(`Has terminado. Pollo con quinoa. ${ALREADY}`);
    });

    it('takes the focus to the title when it was marked in another tab', async () => {
      await finish(
        { ...theirs, [MARK]: json({ statusCode: 409, code: 'RECIPE_ALREADY_MARKED' }, 409) },
        'in',
      );

      await pressMark();

      const heading = await title();
      expect(heading.textContent).toBe('Has terminado');
      expect(document.activeElement).toBe(heading);
      expect(described(heading)).toBe(`Pollo con quinoa ${ALREADY}`);
    });

    // u6
    it('says why it could not, until the person goes back to the steps', async () => {
      await finish(
        { ...theirs, [MARK]: () => Promise.reject(new TypeError('Failed to fetch')) },
        'in',
      );

      await pressMark();

      expect(screen.getByRole('alert').textContent).toBe(
        'Error: sin conexión. Vuelve a intentarlo cuando tengas conexión.',
      );
      expect(document.activeElement).toBe(button());
      press('Atrás, al último paso');
      await screen.findByRole('heading', { level: 1, name: 'Paso 3 de 3' });
      press('Terminar');
      await screen.findByRole('heading', { level: 1, name: 'Has terminado' });
      expect(screen.getByRole('alert').textContent).toBe('');
    });

    it('does not leave with the second tap of «Terminar»', async () => {
      await start({ ...theirs, [MARKS]: marked }, 'in');
      stopClock();
      press('Siguiente');
      press('Siguiente');
      press('Terminar');
      await screen.findByText(ALREADY);

      press('Volver a la receta');

      expect(window.location.pathname).toBe(DONE);
      settled();
      press('Volver a la receta');
      expect(
        await screen.findByRole('heading', { level: 1, name: 'Pollo con quinoa' }),
      ).toBeDefined();
    });
  });

  // u3 to u5 of M5: the complete celebration, in the place of the end.
  describe('celebrating it', () => {
    const PHOTO = 'http://photos.test/small.webp';
    const withPhoto = {
      ...THEIRS,
      photo: { large: 'http://photos.test/large.webp', small: PHOTO },
    };
    const WITHDRAW = `DELETE ${RECIPE}/marks/${TODAY}`;
    const answers = {
      [OWN]: missing,
      [PUBLIC]: json(withPhoto),
      [MARKS]: unmarked,
      [MARK]: added,
    };
    const offline: Answer = () => Promise.reject(new TypeError('Failed to fetch'));
    const photo = () => document.querySelector('main img');
    const undo = () => screen.queryByRole('button', { name: 'Deshacer la marca de cocinada' });
    const tap = async (name: string) => {
      press(name);
      await act(settle);
    };
    async function celebrate(more: Record<string, Answer> = {}) {
      const opened = await finish({ ...answers, ...more }, 'in');
      await tap('Marcar como cocinada');
      return opened;
    }

    it('says so with the recipe, and its title takes the focus and says of what', async () => {
      await celebrate();

      const heading = await title();
      expect(heading.textContent).toBe('¡Hecho!');
      expect(document.activeElement).toBe(heading);
      expect(described(heading)).toBe('Pollo con quinoa Marcada como cocinada');
      expect(document.title).toBe('¡Hecho! Pollo con quinoa · Cocotta');
      expect(window.location.pathname).toBe(DONE);
      expect(photo()?.getAttribute('src')).toBe(PHOTO);
      expect(photo()?.getAttribute('alt')).toBe('');
      // One way on, and no «Atrás».
      expect(screen.getAllByRole('button').map((one) => one.textContent)).toEqual([
        'Deshacer',
        'Volver a la receta',
      ]);
    });

    it('ignores the second tap of a double one', async () => {
      const { requests } = await celebrate({
        [WITHDRAW]: () => Promise.resolve(new Response(null, { status: 204 })),
      });

      await tap('Deshacer la marca de cocinada');
      await tap('Volver a la receta');

      expect(requests).not.toContain(WITHDRAW);
      expect(window.location.pathname).toBe(DONE);
    });

    // u5
    it('goes back to the end when it is undone, with the focus on marking it again', async () => {
      await celebrate({
        [WITHDRAW]: () => Promise.resolve(new Response(null, { status: 204 })),
      });
      settled();

      await tap('Deshacer la marca de cocinada');

      expect((await title()).textContent).toBe('Has terminado');
      const mark = screen.getByRole('button', { name: 'Marcar como cocinada' });
      expect(document.activeElement).toBe(mark);
      // Its description, because a live region that has just appeared is not announced.
      expect(described(mark)).toBe('Info: hemos quitado la marca.');
      expect(screen.getByRole('button', { name: 'Atrás, al último paso' })).toBeDefined();
    });

    // u11
    it('says why it could not undo it, and leaves the focus where it was', async () => {
      await celebrate({ [WITHDRAW]: offline });
      settled();

      await tap('Deshacer la marca de cocinada');

      expect(screen.getByRole('alert').textContent).toBe(
        'Error: sin conexión. Vuelve a intentarlo cuando tengas conexión.',
      );
      expect(document.activeElement).toBe(undo());
      expect((await title()).textContent).toBe('¡Hecho!');
    });

    it('does not celebrate it again when the person goes back and ends it again', async () => {
      let done = false;
      await celebrate({
        [MARK]: () => {
          done = true;
          return added();
        },
        [MARKS]: () => (done ? marked() : unmarked()),
      });
      act(() => {
        window.history.back();
      });
      await screen.findByRole('heading', { level: 1, name: 'Paso 3 de 3' });
      press('Terminar');

      await screen.findByRole('heading', { level: 1, name: 'Has terminado' });
      expect(screen.getByText('Esta receta ya se ha marcado hoy como cocinada.')).toBeDefined();
    });

    // u12
    it('leaves no place for a photo that the recipe does not have', async () => {
      await celebrate({ [PUBLIC]: json(THEIRS) });

      expect(photo()).toBeNull();
      expect(screen.getByText('Pollo con quinoa')).toBeDefined();
    });

    it('asks for the recipe again when the link of the photo has expired, and once', async () => {
      const fresh = 'http://photos.test/fresh.webp';
      let expired = false;
      const { requests } = await celebrate({
        [PUBLIC]: () =>
          json(expired ? { ...withPhoto, photo: { large: fresh, small: fresh } } : withPhoto)(),
      });
      const before = requests.filter((one) => one === PUBLIC).length;
      expired = true;

      fireEvent.error(photo() as Element);
      await act(settle);

      expect(photo()?.getAttribute('src')).toBe(fresh);
      fireEvent.error(photo() as Element);
      await act(settle);
      expect(photo()).toBeNull();
      expect(requests.filter((one) => one === PUBLIC)).toHaveLength(before + 1);
    });

    it('has the photo also after loading the page again, which keeps only the steps', async () => {
      await finish(answers, 'in');
      const state: unknown = window.history.state;
      cleanup();

      await open(DONE, answers, 'in', state);
      await title();
      settled();
      await tap('Marcar como cocinada');

      expect(photo()?.getAttribute('src')).toBe(PHOTO);
    });
  });

  // Nothing of the app is behind it: whoever comes from a link never leaves Cocotta by surprise.
  // L21 of M5: lying down with large text, a notice has no place on the page.
  describe('with an error in a window', () => {
    const OFFLINE = 'Error: sin conexión. Vuelve a intentarlo cuando tengas conexión.';
    const WITHDRAW = `DELETE ${RECIPE}/marks/${TODAY}`;
    const offline: Answer = () => Promise.reject(new TypeError('Failed to fetch'));
    const theirs = { [OWN]: missing, [PUBLIC]: json(THEIRS), [MARKS]: unmarked };
    const dialog = () => screen.queryByRole('alertdialog');
    const inside = (name: string) =>
      within(screen.getByRole('alertdialog')).getByRole('button', { name });
    const tap = async (button: HTMLElement) => {
      button.focus();
      fireEvent.click(button);
      await act(settle);
    };
    const mark = () => screen.getByRole('button', { name: 'Marcar como cocinada', hidden: true });

    /** To the error, with the letters at `scale`. */
    async function fail(answers: Record<string, Answer>, scale = 1.25, lying = true) {
      size = { lying, wide: true };
      document.documentElement.style.fontSize = `${String(16 * scale)}px`;
      const opened = await finish({ ...theirs, [MARK]: offline, ...answers }, 'in');
      await tap(mark());
      return opened;
    }

    it('says why, by its name, and starts on «Cerrar»', async () => {
      await fail({});

      const name = dialog()?.getAttribute('aria-labelledby') ?? '';
      expect(document.getElementById(name)?.textContent).toBe(OFFLINE);
      expect(document.activeElement).toBe(inside('Cerrar'));
      // Once: nothing else says it.
      expect(screen.getAllByText(/sin conexión/)).toHaveLength(1);
      for (const alert of screen.getAllByRole('alert', { hidden: true })) {
        expect(alert.textContent).toBe('');
      }
    });

    it.each([
      ['with the text of always', 1, true],
      ['with the phone upright', 2, false],
    ])('says it on the page %s', async (_, scale, lying) => {
      await fail({}, scale, lying);

      expect(dialog()).toBeNull();
      expect(screen.getByRole('alert').textContent).toBe(OFFLINE);
    });

    it.each(['Cerrar', 'Escape'])(
      'goes away with %s, and ignores a second tap on what was under it',
      async (way) => {
        await fail({});
        settled();

        if (way === 'Escape') fireEvent(screen.getByRole('alertdialog'), new Event('cancel'));
        else await tap(inside(way));

        expect(dialog()).toBeNull();
        expect(screen.queryByText(/sin conexión/)).toBeNull();
        expect(document.activeElement).toBe(mark());
        await tap(screen.getByRole('button', { name: 'Volver a la receta' }));
        expect(window.location.pathname).toBe(DONE);
      },
    );

    it('ignores the second tap of a double one', async () => {
      const { requests } = await fail({});

      await tap(inside('Cerrar'));
      await tap(inside('Reintentar'));

      expect(dialog()).not.toBeNull();
      expect(requests.filter((one) => one === MARK)).toHaveLength(1);
    });

    it('stays while it tries again, and says it again if it fails again', async () => {
      let answer: Answer = offline;
      await fail({ [MARK]: () => answer() });
      const before = dialog();
      settled();

      for (let times = 0; times < 2; times += 1) {
        const last = within(screen.getByRole('alertdialog')).getByText(/sin conexión/);
        let reject: () => void = () => undefined;
        answer = () =>
          new Promise((_, no) => {
            reject = () => {
              no(new TypeError('Failed to fetch'));
            };
          });
        await tap(inside('Reintentar'));
        expect(dialog()).toBe(before);
        reject();
        await act(settle);

        expect(within(screen.getByRole('alertdialog')).getByRole('alert').textContent).toBe(
          OFFLINE,
        );
        // Another text in the live region, so that it is announced each time.
        expect(last.isConnected).toBe(false);
      }

      answer = added;
      await tap(inside('Reintentar'));
      expect(dialog()).toBeNull();
      expect((await title()).textContent).toBe('¡Hecho!');
      expect(document.activeElement).toBe(await title());
    });

    it('tries again to undo the mark, when that was what failed', async () => {
      let answer: Answer = offline;
      const { requests } = await fail({ [MARK]: added, [WITHDRAW]: () => answer() });
      settled();
      await tap(screen.getByRole('button', { name: 'Deshacer la marca de cocinada' }));
      settled();
      answer = () => Promise.resolve(new Response(null, { status: 204 }));

      await tap(inside('Reintentar'));

      expect(requests.filter((one) => one === WITHDRAW)).toHaveLength(2);
      expect(dialog()).toBeNull();
      expect(document.activeElement).toBe(mark());
    });
  });

  describe('opened from its address', () => {
    it.each([
      [COOK, 'Salir'],
      [DONE, 'Volver a la receta'],
    ])('at %s, «%s» puts the recipe in its place', async (path, name) => {
      const back = vi.spyOn(window.history, 'go');
      stopClock();
      await open(path);
      await title();
      settled();
      const entries = window.history.length;

      press(name);

      await screen.findByRole('heading', { level: 1, name: 'Pollo con quinoa' });
      expect(window.location.pathname).toBe(RECIPE);
      expect(window.history.length).toBe(entries);
      expect(back).not.toHaveBeenCalled();
    });

    it('goes from the end to the last step', async () => {
      await open(DONE);
      await title();

      press('Atrás, al último paso');

      expect(await screen.findByRole('heading', { level: 1, name: 'Paso 3 de 3' })).toBeDefined();
      expect(window.location.pathname).toBe(COOK);
    });

    it.each([COOK, DONE])('at %s, a recipe with no steps shows its page', async (path) => {
      await open(path, { [OWN]: json({ ...MINE, steps: [] }) }, 'in');

      await screen.findByRole('heading', { level: 1, name: 'Mi pollo' });
      expect(window.location.pathname).toBe(RECIPE);
    });
  });

  // ADR-0020 § 4: a change of its author does not move the steps of whoever is cooking.
  describe('with the copy of the steps', () => {
    const CHANGED = { ...THEIRS, steps: ['Otra cosa.', 'Y otra.'] };
    const KEY = 'cocotta.cooking';
    /** Closes the page without saying goodbye, as the browser does: what the tab keeps, stays. */
    const close = () => {
      const kept = sessionStorage.getItem(KEY);
      cleanup();
      if (kept !== null) sessionStorage.setItem(KEY, kept);
    };
    const reload = async (answers?: Record<string, Answer>, who?: 'in' | 'out') => {
      const { pathname } = window.location;
      const state: unknown = window.history.state;
      close();
      return open(pathname, answers, who, state);
    };

    it.each([0, 1])('has the same steps when the page loads again on step %i', async (moves) => {
      await start();
      for (let move = 0; move < moves; move += 1) press('Siguiente');

      const { requests } = await reload({ [PUBLIC]: json(CHANGED) });

      expect((await title()).textContent).toBe(`Paso ${String(moves + 1)} de 3`);
      expect(screen.getByText(STEPS[moves] ?? '')).toBeDefined();
      expect(requests).not.toContain(PUBLIC);
    });

    it('has them at the end too, and goes back to them', async () => {
      await start();
      press('Siguiente');
      press('Siguiente');
      press('Terminar');
      await screen.findByRole('heading', { level: 1, name: 'Has terminado' });

      await reload({ [PUBLIC]: json(CHANGED) });

      press('Atrás, al último paso');
      expect(await screen.findByRole('heading', { level: 1, name: 'Paso 3 de 3' })).toBeDefined();
    });

    it('goes away with «Salir», and cooking again takes the steps that there are now', async () => {
      await start();
      press('Siguiente');
      expect(sessionStorage).toHaveLength(1);

      press('Salir');

      await screen.findByRole('heading', { level: 1, name: 'Pollo con quinoa' });
      expect(sessionStorage).toHaveLength(0);
    });

    // Someone who wrote another address over this one never said goodbye.
    it('is not used when cooking starts again, nor for another recipe', async () => {
      await start();
      press('Siguiente');
      close();

      await open(COOK, { [PUBLIC]: json(CHANGED) }, 'out', { cocotta: 'cook-from-recipe' });
      expect((await title()).textContent).toBe('Paso 1 de 2');

      const other = ID.replace('6f', '7a');
      close();
      await open(
        `/recipes/${other}/cook`,
        { [`GET /public/recipes/${other}`]: json({ ...CHANGED, id: other, steps: ['Una.'] }) },
        'out',
        { step: 0 },
      );
      expect(screen.getByText('Una.')).toBeDefined();
    });

    it('is not for another person in the same tab', async () => {
      await start({ [OWN]: json(MINE) }, 'in');
      expect(sessionStorage.getItem(KEY)).toContain(FAKE_UID);

      const { requests } = await reload({ [PUBLIC]: missing }, 'out');

      expect((await title()).textContent).toBe('Receta no disponible');
      expect(requests).toContain(PUBLIC);
    });

    it.each(['{', '{"id":"x"}', JSON.stringify({ id: ID, account: null, title: 'a', steps: [] })])(
      'asks for the recipe when the copy cannot be read: %s',
      async (kept) => {
        sessionStorage.setItem(KEY, kept);
        await open(COOK, undefined, 'out', { step: 1 });

        expect((await title()).textContent).toBe('Paso 2 de 3');
      },
    );

    it('is only lost in a browser without storage', async () => {
      const full = () => {
        throw new DOMException('full', 'QuotaExceededError');
      };
      vi.stubGlobal('sessionStorage', { getItem: full, setItem: full, removeItem: full });

      await start();
      press('Siguiente');

      expect((await title()).textContent).toBe('Paso 2 de 3');
    });
  });

  // L16 of M5. Where it goes and when the styles show it is in `e2e/stories/cooking-lying-down.spec.ts`.
  describe('with a step longer than the window', () => {
    const page = document.documentElement;
    const measure = (scrollHeight: number, scrollTop: number) => {
      vi.spyOn(page, 'clientHeight', 'get').mockReturnValue(400);
      vi.spyOn(page, 'scrollHeight', 'get').mockReturnValue(scrollHeight);
      vi.spyOn(page, 'scrollTop', 'get').mockReturnValue(scrollTop);
      fireEvent.scroll(window);
    };
    const bar = () => document.querySelector<HTMLElement>('[data-reading]');

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('draws how much of it is left, and nothing when it fits', async () => {
      await start();

      measure(1600, 0);
      expect(bar()?.hidden).toBe(false);
      expect(bar()?.style.getPropertyValue('--shown')).toBe('0.25');
      expect(bar()?.style.getPropertyValue('--read')).toBe('0');
      measure(1600, 600);
      expect(bar()?.style.getPropertyValue('--read')).toBe('0.5');
      // Safari goes past the end, and comes back.
      measure(1600, 1300);
      expect(bar()?.style.getPropertyValue('--read')).toBe('1');

      measure(401, 0);
      expect(bar()?.hidden).toBe(true);
    });
  });

  // S3: the screen does not go off while it is open. A browser that cannot do it says nothing.
  describe('with the screen on', () => {
    const release = vi.fn(() => Promise.resolve());
    const request = vi.fn(() => Promise.resolve({ release }));
    const show = (visibilityState: string) => {
      vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(
        visibilityState as DocumentVisibilityState,
      );
      document.dispatchEvent(new Event('visibilitychange'));
    };

    beforeEach(() => {
      release.mockClear();
      request.mockReset();
      request.mockResolvedValue({ release });
      Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
    });

    afterEach(() => {
      vi.restoreAllMocks();
      Reflect.deleteProperty(navigator, 'wakeLock');
    });

    it('asks for it once from the first step to the end, and lets it go with the recipe', async () => {
      await finish();
      expect(request.mock.calls).toEqual([['screen']]);
      expect(release).not.toHaveBeenCalled();

      press('Volver a la receta');

      await screen.findByRole('heading', { level: 1, name: 'Pollo con quinoa' });
      expect(release).toHaveBeenCalledOnce();
    });

    it('asks again when the person comes back, as the browser let it go', async () => {
      await start();
      show('hidden');
      await act(settle);
      expect(request).toHaveBeenCalledOnce();

      show('visible');
      await act(settle);

      expect(request).toHaveBeenCalledTimes(2);
    });

    it('lets go one that arrives after leaving', async () => {
      let arrive: (lock: { release: typeof release }) => void = () => undefined;
      request.mockReturnValue(
        new Promise((resolve) => {
          arrive = resolve;
        }),
      );
      await start();
      press('Salir');
      await screen.findByRole('heading', { level: 1, name: 'Pollo con quinoa' });

      arrive({ release });
      await act(settle);

      expect(release).toHaveBeenCalledOnce();
    });

    it('cooks the same when the phone says no, as with little battery', async () => {
      request.mockRejectedValue(new DOMException('no', 'NotAllowedError'));
      await start();
      await act(settle);

      press('Siguiente');

      expect((await title()).textContent).toBe('Paso 2 de 3');
    });

    it('does not ask while there is nothing to cook', async () => {
      await open(COOK, { [PUBLIC]: missing });
      await title();

      expect(request).not.toHaveBeenCalled();
    });
  });

  describe('with the recipe', () => {
    it('cooks one of its own, also a private one', async () => {
      const { requests } = await open(COOK, { [OWN]: json(MINE) }, 'in');

      expect((await title()).textContent).toBe('Paso 1 de 3');
      expect(document.title).toBe('Paso 1 de 3: Mi pollo · Cocotta');
      expect(requests).not.toContain(PUBLIC);
    });

    it('cooks a public one of someone else, with a session', async () => {
      await open(COOK, { [OWN]: missing, [PUBLIC]: json(THEIRS) }, 'in');

      expect((await title()).textContent).toBe('Paso 1 de 3');
    });

    it('says that it is not there when nobody can see it, and offers signing in', async () => {
      await open(COOK, { [PUBLIC]: missing });

      expect((await title()).textContent).toBe('Receta no disponible');
      expect(screen.getByRole('status').textContent).toBe('Receta no disponible');
      const signIn = screen.getByRole('link', { name: 'Iniciar sesión' });
      expect(signIn.getAttribute('href')).toBe(`/sign-in?next=${encodeURIComponent(COOK)}`);
    });

    it('can be asked for again, or left, when it does not arrive', async () => {
      let tries = 0;
      const answer: Answer = () => {
        tries += 1;
        return tries === 1 ? Promise.reject(new TypeError('offline')) : json(THEIRS)();
      };
      await open(COOK, { [PUBLIC]: answer });
      expect(await screen.findByRole('alert')).toBeDefined();
      expect(screen.getByRole('button', { name: 'Salir' })).toBeDefined();

      press('Reintentar');

      expect((await title()).textContent).toBe('Paso 1 de 3');
    });
  });
});
