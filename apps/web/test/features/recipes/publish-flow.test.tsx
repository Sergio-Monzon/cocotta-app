import type { RecipeRequest, RecipeResponse } from '@cocotta/contracts';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { draftOf, emptyDraft } from '../../../src/features/recipes/recipe-draft';
import { clearRecipeNotice } from '../../../src/features/recipes/recipe-handover';
import { keepUnsaved, unsavedRecipes } from '../../../src/features/recipes/unsaved-recipes';
import {
  addMilk,
  ANA,
  button,
  choose,
  ID,
  inSheet,
  json,
  openInBrowser,
  press,
  SAVED,
  sheet,
  write,
  type Answer,
} from './recipe-form-page';

// From writing a recipe to publishing it, and back to private (D-PUBLISHFLOW, ADR-0018), as a person
// does it, with the history of the browser: nothing is saved nor published until they press a button
// that says so.

const PUBLICATION = `/recipes/${ID}/publication`;
const PUBLISH = `PUT ${PUBLICATION}`;
const WITHDRAW = `DELETE ${PUBLICATION}`;
const PHOTO = `PUT /recipes/${ID}/photo`;
const PUBLIC: RecipeResponse = { ...SAVED, published: true };

const BOX = 'He revisado los ingredientes y los alérgenos';
const MISSING_BOX = /revisa los ingredientes y los alérgenos, y marca la casilla\./;
const REVIEW = 'Revisar la receta';

const gone: Answer = () => Promise.resolve(new Response(null, { status: 204 }));
const offline: Answer = () => Promise.reject(new TypeError('x'));
const refusal = (status: number, code: string) => json({ statusCode: status, code }, status);
/** Each answer once, and the last one from then on. */
const inTurn = (...answers: Answer[]): Answer => {
  let turn = 0;
  return (request) => {
    const answer = answers[Math.min(turn, answers.length - 1)] as Answer;
    turn += 1;
    return answer(request);
  };
};

/** What was sent, as the API gives it back once it is saved. */
const saves: Answer = async (request) => {
  const sent = (await request.clone().json()) as RecipeRequest;
  const ingredients = sent.ingredients.map((line) => ({
    ...line,
    linked: true,
    contains: line.name === 'leche' ? ['milk'] : [],
    mayContain: [],
  }));
  return Response.json({ ...SAVED, ...sent, ingredients }, { status: 201 });
};

/** Everything goes well: what is published comes back as public. */
const WELL: Record<string, Answer> = {
  'POST /recipes': saves,
  [PUBLISH]: json(PUBLIC),
  [WITHDRAW]: gone,
};

const title = () => screen.getByRole('heading', { level: 1 });
const titled = (name: string) => screen.findByRole('heading', { level: 1, name });
const box = () => screen.getByRole('checkbox', { name: BOX });
const ticked = () => box().getAttribute('aria-checked') === 'true';
const buttons = () =>
  within(document.querySelector('main, body') as HTMLElement)
    .queryAllByRole('button')
    .map(({ textContent }) => textContent);
const back = async (name: string) => {
  act(() => {
    window.history.back();
  });
  return titled(name);
};
const describedBy = (element: HTMLElement) =>
  (element.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' ');

const MISSING = /^Para publicarla /;

beforeEach(() => {
  localStorage.clear();
  clearRecipeNotice();
  vi.stubGlobal('scrollTo', vi.fn());
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
  window.history.pushState(null, '', '/recipes');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function choosePhoto() {
  const field = document.querySelector<HTMLInputElement>('input[type="file"]');
  const file = new File(['x'], 'x.jpg', { type: 'image/jpeg' });
  fireEvent.change(field as HTMLInputElement, { target: { files: [file] } });
}

/** From «Mis recetas» to the form of a new one, with everything that publishing needs. */
async function writeWhole(answers: Record<string, Answer> = {}) {
  const page = openInBrowser('/recipes', { ...WELL, ...answers });
  fireEvent.click(await screen.findByRole('link', { name: 'Nueva receta' }));
  await titled('Nueva receta');
  write('Título', 'Croquetas');
  await addMilk();
  write('Paso 1', 'Remueve.');
  fireEvent.click(screen.getByRole('radio', { name: 'Fácil' }));
  return page;
}

async function review(answers: Record<string, Answer> = {}) {
  const page = await writeWhole(answers);
  press('Revisar y publicar');
  await titled(REVIEW);
  return page;
}

/** From the page of the recipe that is saved to its review. */
async function reviewSaved(answers: Record<string, Answer> = {}) {
  const page = openInBrowser(`/recipes/${ID}`, { ...WELL, ...answers });
  fireEvent.click(await screen.findByRole('link', { name: 'Revisar y publicar' }));
  await titled(REVIEW);
  return page;
}

const keysOf = (sent: { key: string }[]) => sent.map(({ key }) => key);

describe('a new recipe, up to its review', () => {
  it('says who sees it, and once what it lacks to be published', async () => {
    openInBrowser('/recipes/new', WELL);
    expect(screen.getByText('Solo la verás tú, hasta que la publiques.')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull();
    expect(screen.queryByText(/hace falta/)).toBeNull();
    const missing = () => screen.queryByText(MISSING)?.textContent;
    expect(missing()).toBe('Para publicarla faltan los pasos y la dificultad.');
    expect(describedBy(button('Revisar y publicar'))).toBe(missing());

    write('Paso 1', 'Remueve.');
    expect(missing()).toBe('Para publicarla falta la dificultad.');
    fireEvent.click(screen.getByRole('radio', { name: 'Fácil' }));
    expect(missing()).toBeUndefined();
    expect(button('Revisar y publicar').hasAttribute('aria-describedby')).toBe(false);
    write('Paso 1', '  ');
    expect(missing()).toBe('Para publicarla faltan los pasos.');
    await act(() => Promise.resolve());
  });

  it('asks for the steps and the difficulty only to publish it', async () => {
    const { sent } = openInBrowser('/recipes/new', WELL);
    write('Título', 'Croquetas');
    await addMilk();

    press('Revisar y publicar');

    const step = screen.getByLabelText('Paso 1');
    expect(document.activeElement).toBe(step);
    expect(describedBy(step)).toContain('añade al menos un paso para publicar la receta.');
    expect(describedBy(screen.getByRole('group', { name: 'Dificultad' }))).toContain(
      'elige la dificultad para publicar la receta.',
    );
    expect(screen.getByText(/revisa los campos marcados para publicar la receta\./)).toBeDefined();
    expect(screen.queryByText(MISSING)).toBeNull();
    write('Paso 1', 'Remueve.');
    // The only one left is said again above the buttons, and heard once.
    expect(screen.getAllByText(/elige la dificultad para publicar/)).toHaveLength(2);
    expect(
      screen
        .getAllByRole('alert')
        .filter(({ textContent }) => textContent.includes('elige la dificultad')),
    ).toHaveLength(1);

    press('Guardar como privada');

    await screen.findByText(/receta guardada\./);
    expect(keysOf(sent)).toEqual(['POST /recipes']);
  });

  it('ends its errors as the button that was pressed', () => {
    openInBrowser('/recipes/new');
    press('Revisar y publicar');
    expect(screen.getByText(/escribe un título para publicar la receta/)).toBeDefined();
    expect(screen.getByText(/añade al menos un ingrediente para publicar la receta/)).toBeDefined();

    press('Guardar como privada');

    expect(screen.getByText(/escribe un título para guardar la receta/)).toBeDefined();
    expect(screen.queryByText(/para publicar la receta/)).toBeNull();
    expect(screen.queryByText(/al menos un paso/)).toBeNull();
    expect(document.activeElement).toBe(screen.getByLabelText('Título'));
  });

  it('goes to add a step when there is none to write in', async () => {
    openInBrowser('/recipes/new');
    write('Título', 'Croquetas');
    await addMilk();
    press('Quitar el paso 1');
    press('Revisar y publicar');
    expect(document.activeElement).toBe(button('Añadir un paso'));
    expect(describedBy(button('Añadir un paso'))).toContain('añade al menos un paso');
  });

  // Pressing Intro in a field never publishes anything.
  it('saves it as private with the keyboard', async () => {
    const { sent } = await writeWhole();
    expect(button('Guardar como privada').getAttribute('type')).toBe('submit');
    expect(button('Revisar y publicar').getAttribute('type')).toBe('button');
    fireEvent.submit(screen.getByLabelText('Título'));
    await screen.findByText(/receta guardada\./);
    expect(keysOf(sent)).toEqual(['POST /recipes']);
  });

  it('asks for the time and the servings only to whoever wants to say them', async () => {
    openInBrowser('/recipes/new');
    expect(screen.queryByLabelText('Raciones')).toBeNull();

    press('Añadir tiempo y raciones');

    expect(document.activeElement).toBe(screen.getAllByLabelText('Horas')[0]);
    write('Raciones', '4');
    write('Raciones', '');
    expect(screen.getByLabelText('Raciones')).toBeDefined();
    await act(() => Promise.resolve());
  });
});

describe('the review', () => {
  it('shows what the author has to look at, and has saved nothing', async () => {
    const { sent } = await review();

    expect(document.activeElement).toBe(title());
    expect(window.location.pathname).toBe('/recipes/new/review');
    expect(await screen.findByText('@marta_cocina')).toBeDefined();
    expect(document.body.textContent).toContain(
      'La podrá ver cualquiera, con tu alias, @marta_cocina.',
    );
    expect(
      screen.getByRole('heading', { name: 'Ingredientes' }).closest('section')?.textContent,
    ).toBe('IngredientesCambiar ingredientesleche');
    expect(
      within(screen.getByRole('list', { name: 'Alérgenos' })).getByText('Por leche'),
    ).toBeDefined();
    expect(screen.queryByText('Ingredientes que Cocotta no conoce')).toBeNull();
    expect(screen.queryByText(/Puede haber/)).toBeNull();
    expect(ticked()).toBe(false);
    expect(buttons()).toEqual(
      expect.arrayContaining(['Cambiar ingredientes', 'Publicar receta', 'Guardar como privada']),
    );
    expect(sent).toEqual([]);
  });

  it('needs the box, publishes, and «Atrás» never comes back to it', async () => {
    const { sent } = await review({ [`GET /recipes/${ID}`]: json(PUBLIC) });
    press('Publicar receta');
    expect(screen.getAllByText(MISSING_BOX)).toHaveLength(1);
    expect(document.activeElement).toBe(box());
    expect(describedBy(box())).toMatch(MISSING_BOX);
    expect(sent).toEqual([]);

    fireEvent.click(box());
    expect(screen.queryByText(MISSING_BOX)).toBeNull();
    press('Publicar receta');

    expect(await screen.findByText(/tu receta ya está publicada\./)).toBeDefined();
    expect(document.activeElement).toBe(title());
    expect(window.location.pathname).toBe(`/recipes/${ID}`);
    expect(keysOf(sent)).toEqual(['POST /recipes', PUBLISH]);
    expect(sent[1]?.body).toEqual({
      allergensReviewed: true,
      ingredients: [{ name: 'leche', note: '', savedAllergens: [], addedAllergens: [] }],
    });
    expect(unsavedRecipes(ANA)).toEqual([]);
    await back('Mis recetas');
  });

  it('keeps what is written, the photo and the box when the person goes back', async () => {
    const { sent } = await writeWhole({ [PHOTO]: json(SAVED) });
    choosePhoto();
    press('Revisar y publicar');
    await titled(REVIEW);
    fireEvent.click(box());

    await back('Nueva receta');

    expect(document.activeElement).toBe(title());
    expect(screen.getByLabelText<HTMLInputElement>('Título').value).toBe('Croquetas');
    write('Título', 'Croquetas de jamón');
    press('Revisar y publicar');
    await titled(REVIEW);
    expect(ticked()).toBe(true);
    press('Publicar receta');
    await screen.findByText(/tu receta ya está publicada\./);
    expect(keysOf(sent)).toEqual(['POST /recipes', PHOTO, PUBLISH]);
  });

  it('opens the form at the ingredients, and asks for the box again once they change', async () => {
    await review();
    fireEvent.click(box());

    press('Cambiar ingredientes');

    await titled('Nueva receta');
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Ingredientes' }));
    press('Añadir un ingrediente');
    await choose('pan', /^Usar/);
    fireEvent.click(inSheet('Añadir'));
    press('Revisar y publicar');
    await titled(REVIEW);
    expect(ticked()).toBe(false);
    expect(document.activeElement).toBe(title());
  });

  it('lets the author say the allergens of an ingredient that Cocotta does not know', async () => {
    const { sent } = await reviewSaved();
    expect(screen.getByText('Ingredientes que Cocotta no conoce')).toBeDefined();
    // The note of an ingredient is part of what is reviewed.
    expect(screen.getByText('leche y pan (duro)')).toBeDefined();
    expect(screen.getByText('No sabemos qué alérgenos lleva')).toBeDefined();
    expect(screen.getByText(/^Puede haber más alérgenos/)).toBeDefined();
    expect(buttons()).not.toContain('Guardar la receta');
    fireEvent.click(box());

    press('Indicar alérgenos de pan');
    fireEvent.click(within(sheet()).getByRole('checkbox', { name: 'gluten' }));
    fireEvent.click(inSheet('Guardar'));

    expect(screen.getByText('Lleva gluten, según tú')).toBeDefined();
    expect(screen.getByText('Por pan')).toBeDefined();
    expect(ticked()).toBe(false);
    expect(buttons()).toContain('Guardar la receta');
    fireEvent.click(box());
    press('Publicar receta');

    // What they said goes with the publication, so that it is never public without it.
    await screen.findByText(/tu receta ya está publicada\./);
    expect(keysOf(sent)).toEqual([PUBLISH]);
    expect(sent[0]?.body).toMatchObject({
      ingredients: [
        { name: 'leche' },
        { name: 'pan', note: 'duro', savedAllergens: [], addedAllergens: ['gluten'] },
      ],
    });
    await waitFor(() => {
      expect(unsavedRecipes(ANA)).toEqual([]);
    });
  });

  // However many they are, one line: each ingredient says why in its own row.
  it('warns once of all the ones that nobody knows', async () => {
    const own = SAVED.ingredients.slice(1);
    const sauce = own.map((line) => ({ ...line, name: 'salsa' }));
    await reviewSaved({
      [`GET /recipes/${ID}`]: json({
        ...SAVED,
        ingredients: [...own, ...sauce],
        allergens: { status: 'not_declared' },
      }),
    });
    expect(screen.getAllByText('No sabemos qué alérgenos lleva')).toHaveLength(2);
    expect(screen.getByText(/^Puede haber/).textContent).toBe(
      'Puede haber alérgenos. 2 ingredientes no están en la lista de Cocotta.',
    );
  });

  it('says that nothing declared is not nothing in it', async () => {
    const salt = { ...SAVED.ingredients[0], name: 'sal', contains: [] };
    await reviewSaved({
      [`GET /recipes/${ID}`]: json({
        ...SAVED,
        ingredients: [salt],
        allergens: { status: 'not_declared' },
      }),
    });
    expect(screen.getByText('Sin alérgenos declarados')).toBeDefined();
    expect(screen.getByText('No quiere decir que no lleve ninguno.')).toBeDefined();
  });

  it('saves it as private from there, without the box', async () => {
    const { sent } = await review();
    press('Guardar como privada');
    await screen.findByText(/receta guardada\./);
    expect(keysOf(sent)).toEqual(['POST /recipes']);
    await back('Mis recetas');
  });

  it('speaks of the alias without it when it could not be read', async () => {
    await review({ 'GET /me': json({}, 500) });
    expect(screen.getByText('La podrá ver cualquiera, con tu alias.')).toBeDefined();
  });

  it('says that it is publishing, and does it once', async () => {
    let finish: (response: Response) => void = () => undefined;
    const { sent } = await reviewSaved({
      [PUBLISH]: () => new Promise((resolve) => (finish = resolve)),
    });
    fireEvent.click(box());
    press('Publicar receta');
    expect(await screen.findByText(/publicando la receta…/)).toBeDefined();
    press('Publicar receta');
    press('Indicar alérgenos de pan');
    expect(screen.queryByRole('dialog')).toBeNull();
    finish(Response.json(PUBLIC));
    await screen.findByText(/tu receta ya está publicada\./);
    expect(sent).toHaveLength(1);
  });
});

describe('a recipe that could not be published', () => {
  it.each([
    [
      'the API refuses it',
      refusal(503, 'PHOTO_BUSY'),
      /la receta no se ha publicado, pero no has perdido nada/,
    ],
    ['there are too many requests', refusal(429, 'REQUESTS_TOO_FAST'), /vas muy rápido/],
    ['nobody answers', offline, /no sabemos si la receta se ha publicado\. Vuelve a intentarlo\./],
    ['the answer says nothing', json({}, 502), /no sabemos si la receta se ha publicado/],
    ['the answer is outside the contract', json({}), /no sabemos si la receta se ha publicado/],
  ] as const)('says it when %s, and trying again publishes it', async (_, answer, text) => {
    const { sent } = await review({ [PUBLISH]: inTurn(answer, json(PUBLIC)) });
    fireEvent.click(box());
    press('Publicar receta');

    expect(await screen.findByText(text)).toBeDefined();
    expect(ticked()).toBe(true);
    expect(buttons()).toContain('Guardar como privada');
    press('Publicar receta');

    await screen.findByText(/tu receta ya está publicada\./);
    // Trying again never creates another one.
    expect(keysOf(sent)).toEqual(['POST /recipes', PUBLISH, PUBLISH]);
  });

  it.each([
    ['our side fails', json({}, 503), /la receta no se ha publicado, pero no has perdido nada/],
    ['there is no network', offline, /sin conexión/],
  ])('says it when it could not even be saved because %s', async (_, answer, text) => {
    const { sent } = await review({ 'POST /recipes': answer });
    fireEvent.click(box());
    press('Publicar receta');
    expect(await screen.findByText(text)).toBeDefined();
    expect(keysOf(sent)).toEqual(['POST /recipes']);
    expect(unsavedRecipes(ANA)).toHaveLength(1);
  });

  it('makes it private before it says that it is, when nobody knows if it was published', async () => {
    const { sent } = await review({
      [PUBLISH]: offline,
      [WITHDRAW]: inTurn(offline, gone),
    });
    fireEvent.click(box());
    press('Publicar receta');
    await screen.findByText(/no sabemos si la receta se ha publicado/);

    press('Guardar como privada');
    expect(
      await screen.findByText(
        /no se ha podido hacer privada la receta: puede que la vea cualquiera\./,
      ),
    ).toBeDefined();
    expect(title().textContent).toBe(REVIEW);

    press('Guardar como privada');
    await screen.findByText(/receta guardada\./);
    expect(keysOf(sent)).toEqual([
      'POST /recipes',
      PUBLISH,
      WITHDRAW,
      WITHDRAW,
      `PUT /recipes/${ID}`,
    ]);
  });

  it('says that the photo is why, and does not save it again', async () => {
    const { sent } = await writeWhole({ [PHOTO]: inTurn(json({}, 503), json(SAVED)) });
    choosePhoto();
    press('Revisar y publicar');
    await titled(REVIEW);
    fireEvent.click(box());
    press('Publicar receta');
    expect(
      await screen.findByText(
        /no se ha podido subir la foto, así que la receta no se ha publicado/,
      ),
    ).toBeDefined();

    press('Publicar receta');
    await screen.findByText(/tu receta ya está publicada\./);
    expect(keysOf(sent)).toEqual(['POST /recipes', PHOTO, PHOTO, PUBLISH]);
  });

  it('does not send a photo again that is already there', async () => {
    const { sent } = await writeWhole({
      [PHOTO]: json(SAVED),
      [PUBLISH]: inTurn(offline, json(PUBLIC)),
    });
    choosePhoto();
    press('Revisar y publicar');
    await titled(REVIEW);
    fireEvent.click(box());
    press('Publicar receta');
    await screen.findByText(/no sabemos/);
    press('Publicar receta');
    await screen.findByText(/tu receta ya está publicada\./);
    expect(keysOf(sent)).toEqual(['POST /recipes', PHOTO, PUBLISH, PUBLISH]);
  });

  it('says from when there is a place for one more photo', async () => {
    await writeWhole({ [PHOTO]: refusal(429, 'PHOTOS_DAILY_FULL') });
    choosePhoto();
    press('Revisar y publicar');
    await titled(REVIEW);
    fireEvent.click(box());
    press('Publicar receta');
    expect(await screen.findByText(/ya has subido 100 fotos/)).toBeDefined();
    expect(title().textContent).toBe(REVIEW);
  });

  it('opens the form at a photo that is not valid', async () => {
    await writeWhole({ [PHOTO]: refusal(422, 'PHOTO_UNREADABLE') });
    choosePhoto();
    press('Revisar y publicar');
    await titled(REVIEW);
    fireEvent.click(box());
    press('Publicar receta');
    await titled('Nueva receta');
    expect(screen.getByText(/no hemos podido abrir esa foto/)).toBeDefined();
    expect(document.activeElement).toBe(button('Cambiar la foto'));
  });

  it('shows what another tab changed, and asks to review it', async () => {
    const [milk, bread] = SAVED.ingredients;
    const nuts = { ...bread, name: 'nueces', note: '', addedAllergens: ['nuts'] };
    const { sent } = await reviewSaved({
      [`GET /recipes/${ID}`]: inTurn(
        json(SAVED),
        json(SAVED),
        json({ ...SAVED, ingredients: [milk, bread, nuts] }),
      ),
      [PUBLISH]: inTurn(refusal(409, 'RECIPE_CHANGED'), json(PUBLIC)),
    });
    press('Indicar alérgenos de pan');
    fireEvent.click(within(sheet()).getByRole('checkbox', { name: 'gluten' }));
    fireEvent.click(inSheet('Guardar'));
    fireEvent.click(box());
    press('Publicar receta');

    expect(
      await screen.findByText(
        /los ingredientes o los alérgenos han cambiado\. Revísalos y vuelve a marcar la casilla\./,
      ),
    ).toBeDefined();
    expect(ticked()).toBe(false);
    expect(screen.getByText('Por nueces')).toBeDefined();
    // What the person said is not lost either.
    expect(screen.getByText('Por pan')).toBeDefined();
    fireEvent.click(box());
    press('Publicar receta');
    await screen.findByText(/tu receta ya está publicada\./);
    expect(keysOf(sent)).toEqual([PUBLISH, PUBLISH]);
    expect(sent[1]?.body).toMatchObject({
      ingredients: [
        { name: 'leche' },
        { name: 'pan', savedAllergens: [], addedAllergens: ['gluten'] },
        { name: 'nueces', savedAllergens: ['nuts'], addedAllergens: ['nuts'] },
      ],
    });
  });

  it('asks for what another tab took out', async () => {
    await reviewSaved({
      [`GET /recipes/${ID}`]: inTurn(
        json(SAVED),
        json(SAVED),
        json({ ...SAVED, difficulty: null }),
      ),
      [PUBLISH]: refusal(409, 'RECIPE_NOT_PUBLISHABLE'),
    });
    fireEvent.click(box());
    press('Publicar receta');
    await titled('Editar la receta');
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Fácil' }));
    expect(screen.getAllByText(/elige la dificultad para publicar/)).toHaveLength(2);
  });

  it.each([
    [json({}, 500), /la receta no se ha publicado/],
    [refusal(404, 'RECIPE_NOT_FOUND'), 'No encontramos esta receta'],
  ])('says it when it cannot be read again either', async (answer, text) => {
    await reviewSaved({
      [`GET /recipes/${ID}`]: inTurn(json(SAVED), json(SAVED), answer),
      [PUBLISH]: refusal(409, 'RECIPE_CHANGED'),
    });
    fireEvent.click(box());
    press('Publicar receta');
    expect(await screen.findByText(text)).toBeDefined();
  });

  it('says that the recipe is no longer there', async () => {
    await reviewSaved({ [PUBLISH]: refusal(404, 'RECIPE_NOT_FOUND') });
    fireEvent.click(box());
    press('Publicar receta');
    expect(await screen.findByText('No encontramos esta receta')).toBeDefined();
  });
});

describe('arriving at the review', () => {
  /** Loads the page again: what was in memory is lost, and the history is not. */
  const reload = (unmount: () => void, answers: Record<string, Answer> = {}) => {
    unmount();
    return openAgain(answers);
  };
  const openAgain = (answers: Record<string, Answer>) => {
    const { pathname } = window.location;
    const state = window.history.state as object | null;
    window.history.back();
    return new Promise<ReturnType<typeof openInBrowser>>((resolve) => {
      window.addEventListener(
        'popstate',
        () => {
          resolve(openInBrowser(pathname, { ...WELL, ...answers }, state));
        },
        { once: true },
      );
    });
  };

  it('goes back to the form with what was written, and says that the photo is lost', async () => {
    const { unmount } = await writeWhole();
    choosePhoto();
    press('Revisar y publicar');
    await titled(REVIEW);

    await reload(unmount);

    await titled('Nueva receta');
    expect(screen.getByLabelText<HTMLInputElement>('Título').value).toBe('Croquetas');
    expect(screen.getByText(/seguimos por donde lo dejaste/)).toBeDefined();
    expect(screen.getByText(/no hemos podido recuperar la foto que elegiste\./)).toBeDefined();
    expect(describedBy(button('Elegir una foto'))).toContain('no hemos podido recuperar la foto');

    press('Descartar los cambios');
    expect(screen.getByLabelText<HTMLInputElement>('Título').value).toBe('');
    expect(screen.queryByText(/no hemos podido recuperar/)).toBeNull();
    expect(unsavedRecipes(ANA)).toEqual([]);
  });

  it('stays in the one that the page of the recipe opened', async () => {
    const { unmount } = await reviewSaved();
    fireEvent.click(box());
    await reload(unmount);
    await titled(REVIEW);
    expect(ticked()).toBe(false);
  });

  it('goes to «Mis recetas» when there is nothing to review', async () => {
    openInBrowser('/recipes/new/review', WELL);
    await titled('Mis recetas');
    expect(window.location.pathname).toBe('/recipes');
  });

  it('goes to the page of a public recipe with no changes', async () => {
    openInBrowser(`/recipes/${ID}/review`, { ...WELL, [`GET /recipes/${ID}`]: json(PUBLIC) });
    await screen.findByText('La puede ver cualquiera');
    expect(window.location.pathname).toBe(`/recipes/${ID}`);
  });

  it('opens the form when the difficulty is missing, and goes to it', async () => {
    openInBrowser(`/recipes/${ID}`, {
      ...WELL,
      [`GET /recipes/${ID}`]: json({ ...SAVED, difficulty: null }),
    });
    fireEvent.click(await screen.findByRole('link', { name: 'Revisar y publicar' }));
    await titled('Editar la receta');
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Fácil' }));
    });
    expect(screen.getAllByText(/elige la dificultad para publicar la receta/)).toHaveLength(2);
    fireEvent.click(screen.getByRole('radio', { name: 'Fácil' }));
    press('Guardar la receta');
    await screen.findByText(/receta guardada\./);
    expect(window.location.pathname).toBe(`/recipes/${ID}`);
  });

  it('opens the form when there are changes that are not saved', async () => {
    keepUnsaved(ANA, { key: ID, recipeId: ID, draft: { ...draftOf(SAVED), title: 'Otra' } });
    openInBrowser(`/recipes/${ID}`, WELL);
    fireEvent.click(await screen.findByRole('link', { name: 'Revisar y publicar' }));
    await titled('Editar la receta');
    expect(screen.getByLabelText<HTMLInputElement>('Título').value).toBe('Otra');
    expect(screen.getByText(/seguimos por donde lo dejaste/)).toBeDefined();
  });
});

describe('the photo that a copy lost', () => {
  const withPhoto = {
    ...SAVED,
    photo: { large: 'https://p.test/l.webp', small: 'https://p.test/s.webp' },
  };
  const LOST = /no hemos podido recuperar la foto que elegiste/;

  it('brings back the description of the one that is saved, and goes with another', async () => {
    keepUnsaved(ANA, {
      key: ID,
      recipeId: ID,
      draft: { ...draftOf(withPhoto), photoAlt: 'La que elegí' },
      photoChosen: true,
    });
    openInBrowser(`/recipes/${ID}/edit`, { [`GET /recipes/${ID}`]: json(withPhoto) });
    await titled('Editar la receta');
    expect(await screen.findByText(LOST)).toBeDefined();
    expect(screen.getByLabelText<HTMLInputElement>('Qué se ve en la foto (opcional)').value).toBe(
      'Un plato',
    );
    write('Título', 'Otra');
    expect(unsavedRecipes(ANA)[0]?.photoChosen).toBe(true);

    choosePhoto();
    expect(screen.queryByText(LOST)).toBeNull();
    press('Quitarla');
    expect(unsavedRecipes(ANA)[0]?.photoChosen).toBe(false);
  });

  it('says nothing when nobody had chosen one', async () => {
    keepUnsaved(ANA, { key: ID, recipeId: ID, draft: { ...draftOf(SAVED), title: 'Otra' } });
    openInBrowser(`/recipes/${ID}/edit`);
    await titled('Editar la receta');
    expect(screen.queryByText(LOST)).toBeNull();
  });
});

describe('changing a public recipe', () => {
  const answers = {
    ...WELL,
    [`GET /recipes/${ID}`]: json(PUBLIC),
    [`PUT /recipes/${ID}`]: json(PUBLIC),
  };
  const NOTE = 'Cualquiera verá los cambios cuando guardes.';

  async function edit(more: Record<string, Answer> = {}) {
    const page = openInBrowser(`/recipes/${ID}`, { ...answers, ...more });
    fireEvent.click(await screen.findByRole('link', { name: 'Editar' }));
    await titled('Editar la receta');
    return page;
  }
  const addNuts = async () => {
    press('Añadir un ingrediente');
    await choose('nueces', /^Usar/);
    fireEvent.click(inSheet('Añadir'));
  };

  it('saves at once what needs no review, and says who will see it', async () => {
    const { sent } = await edit();
    expect(screen.queryByText(/Solo la verás tú/)).toBeNull();
    expect(screen.queryByRole('radio', { name: 'Sin indicar' })).toBeNull();
    expect(describedBy(button('Guardar la receta'))).toBe(NOTE);
    expect(screen.queryByRole('button', { name: /Revisar/ })).toBeNull();
    write('Título', 'Croquetas de jamón');
    press('Guardar la receta');
    await screen.findByText(/receta guardada\./);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.body).not.toHaveProperty('allergensReviewed');
    await back('Mis recetas').catch(() => undefined);
  });

  it('never leaves it without steps', async () => {
    const { sent } = await edit();
    for (const step of ['Paso 1', 'Paso 2', 'Paso 3']) write(step, '');
    press('Guardar la receta');
    expect(screen.getAllByText(/añade al menos un paso para guardar la receta/)).toHaveLength(2);
    expect(sent).toEqual([]);
  });

  it('reviews the ingredients that change, and saves there', async () => {
    const { sent } = await edit();
    await addNuts();
    expect(screen.queryByText(NOTE)).toBeNull();
    fireEvent.submit(screen.getByLabelText('Título'));

    await titled(REVIEW);
    expect(screen.getByText(NOTE)).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Publicar receta' })).toBeNull();
    press('Guardar la receta');
    expect(document.activeElement).toBe(box());
    expect(sent).toEqual([]);
    fireEvent.click(box());
    press('Guardar la receta');

    await screen.findByText(/receta guardada\./);
    expect(keysOf(sent)).toEqual([`PUT /recipes/${ID}`]);
    expect(sent[0]?.body).toMatchObject({ allergensReviewed: true });
    expect(window.location.pathname).toBe(`/recipes/${ID}`);
  });

  it('asks to review them when they changed in another tab', async () => {
    const { sent } = await edit({
      [`PUT /recipes/${ID}`]: inTurn(refusal(409, 'ALLERGENS_NOT_REVIEWED'), json(PUBLIC)),
    });
    press('Guardar la receta');
    await titled(REVIEW);
    expect(screen.getByText(/los ingredientes o los alérgenos han cambiado/)).toBeDefined();
    fireEvent.click(box());
    expect(screen.queryByText(/los ingredientes o los alérgenos han cambiado/)).toBeNull();
    press('Guardar la receta');
    await screen.findByText(/receta guardada\./);
    expect(sent[1]?.body).toMatchObject({ allergensReviewed: true });
  });

  it('says it when they cannot be read again', async () => {
    await edit({
      [`GET /recipes/${ID}`]: inTurn(json(PUBLIC), json(PUBLIC), json({}, 500)),
      [`PUT /recipes/${ID}`]: refusal(409, 'ALLERGENS_NOT_REVIEWED'),
    });
    press('Guardar la receta');
    expect(await screen.findByText(/algo ha fallado por nuestra parte/)).toBeDefined();
  });
});

describe('what ends after the person has left the screen that asked for it', () => {
  /** An answer that waits until the test lets it go. */
  const held = (answer: Answer) => {
    let release: () => void = () => undefined;
    const open = new Promise<void>((resolve) => {
      release = resolve;
    });
    return {
      answer: (request: Request) => open.then(() => answer(request)),
      release: () => {
        release();
      },
    };
  };
  const addNuts = async () => {
    press('Añadir un ingrediente');
    await choose('nueces', /^Usar/);
    fireEvent.click(inSheet('Añadir'));
  };

  it('never saves in a public recipe what was written after the review', async () => {
    const put = held((request) =>
      saves(request).then(async (reply) =>
        Response.json({ ...((await reply.json()) as object), published: true }),
      ),
    );
    const { sent } = openInBrowser(`/recipes/${ID}`, {
      ...WELL,
      [`GET /recipes/${ID}`]: json(PUBLIC),
      [`PUT /recipes/${ID}`]: put.answer,
    });
    fireEvent.click(await screen.findByRole('link', { name: 'Editar' }));
    await titled('Editar la receta');
    await addNuts();
    press('Revisar los cambios');
    await titled(REVIEW);
    fireEvent.click(box());
    press('Guardar la receta');
    await back('Editar la receta');
    press('Quitar nueces');

    put.release();

    await screen.findByText(/receta guardada\./);
    expect(keysOf(sent)).toEqual([`PUT /recipes/${ID}`]);
    // It waits as changes that are not saved.
    expect(unsavedRecipes(ANA)[0]?.draft.ingredients).toHaveLength(2);
  });

  it('opens the review again when what it published had changed', async () => {
    const publication = held(refusal(409, 'RECIPE_CHANGED'));
    await review({ [PUBLISH]: publication.answer });
    fireEvent.click(box());
    press('Publicar receta');
    await back('Nueva receta');

    publication.release();

    await titled(REVIEW);
    expect(screen.getByText(/los ingredientes o los alérgenos han cambiado/)).toBeDefined();
    expect(ticked()).toBe(false);
  });

  it('says that it is public on the page of the recipe, which had opened before', async () => {
    const publication = held(json(PUBLIC));
    let published = false;
    await reviewSaved({
      [`GET /recipes/${ID}`]: (request) => json(published ? PUBLIC : SAVED)(request),
      [PUBLISH]: publication.answer,
    });
    fireEvent.click(box());
    press('Publicar receta');
    await back('Croquetas');
    expect(screen.getByText('Privada')).toBeDefined();

    published = true;
    publication.release();

    expect(await screen.findByText('Pública')).toBeDefined();
  });

  it('creates a new recipe again when it was deleted before it could be published', async () => {
    const { sent } = await review({
      [PUBLISH]: inTurn(json({}, 400), refusal(404, 'RECIPE_NOT_FOUND'), json(PUBLIC)),
    });
    fireEvent.click(box());
    press('Publicar receta');
    await screen.findByText(/la receta no se ha publicado/);
    press('Publicar receta');
    await waitFor(() => {
      expect(keysOf(sent)).toEqual(['POST /recipes', PUBLISH, PUBLISH]);
    });
    await screen.findByText(/la receta no se ha publicado, pero no has perdido nada/);
    expect(unsavedRecipes(ANA)[0]).toMatchObject({ recipeId: null, draft: { title: 'Croquetas' } });

    press('Publicar receta');
    await screen.findByText(/tu receta ya está publicada\./);
    expect(keysOf(sent).slice(3)).toEqual(['POST /recipes', PUBLISH]);
  });

  it('goes back to what is saved, and not before it, when the changes are thrown away', async () => {
    keepUnsaved(ANA, {
      key: ID,
      recipeId: ID,
      draft: { ...draftOf(SAVED), title: 'Croquetas de boletus' },
    });
    openInBrowser(`/recipes/${ID}/edit`, {
      ...WELL,
      [`PUT /recipes/${ID}`]: saves,
      [PHOTO]: json({}, 503),
    });
    await titled('Editar la receta');
    choosePhoto();
    press('Guardar la receta');
    await screen.findByText(/la foto no se ha podido subir/);
    write('Título', 'Otra cosa');

    press('Descartar los cambios');

    expect(screen.getByLabelText<HTMLInputElement>('Título').value).toBe('Croquetas de boletus');
  });
});

describe('the page of one’s own recipe', () => {
  const read = `GET /recipes/${ID}`;
  const HIDE = 'Hacerla privada';
  const confirm = () => {
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: HIDE }));
  };

  it('says who sees it, and offers what goes with it', async () => {
    openInBrowser(`/recipes/${ID}`, WELL);
    expect(await screen.findByText('Privada')).toBeDefined();
    expect(screen.getByText('Solo la ves tú')).toBeDefined();
    expect(screen.getByRole('link', { name: 'Revisar y publicar' }).getAttribute('href')).toBe(
      `/recipes/${ID}/review`,
    );
    expect(screen.getByRole('link', { name: 'Editar' })).toBeDefined();
    expect(buttons()).not.toContain('Copiar el enlace');
    expect(buttons()).not.toContain(HIDE);
  });

  it('asks only to finish one without steps', async () => {
    openInBrowser(`/recipes/${ID}`, { ...WELL, [read]: json({ ...SAVED, steps: [] }) });
    expect(await screen.findByRole('link', { name: 'Completar la receta' })).toBeDefined();
    expect(screen.queryByRole('link', { name: 'Editar' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Revisar y publicar' })).toBeNull();
  });

  it('makes it private once the person confirms it, and says it', async () => {
    let finish: (response: Response) => void = () => undefined;
    const { sent } = openInBrowser(`/recipes/${ID}`, {
      ...WELL,
      [read]: json(PUBLIC),
      [WITHDRAW]: () => new Promise((resolve) => (finish = resolve)),
    });
    expect(await screen.findByText('Pública')).toBeDefined();
    expect(screen.queryByRole('link', { name: 'Revisar y publicar' })).toBeNull();
    press(HIDE);
    const dialog = within(screen.getByRole('alertdialog'));
    expect(dialog.getByText('¿Hacer privada esta receta?')).toBeDefined();
    expect(
      dialog.getByText('Solo la verás tú. Puedes volver a publicarla cuando quieras.'),
    ).toBeDefined();
    fireEvent.click(dialog.getByRole('button', { name: 'Cancelar' }));
    expect(sent).toEqual([]);
    press(HIDE);
    confirm();
    expect(await screen.findByText(/haciendo privada la receta…/)).toBeDefined();
    for (const name of [HIDE, 'Copiar el enlace', 'Borrar la receta']) {
      expect(button(name).getAttribute('aria-disabled')).toBe('true');
    }
    finish(new Response(null, { status: 204 }));

    expect(await screen.findByText(/tu receta ya es privada\./)).toBeDefined();
    expect(document.activeElement).toBe(title());
    expect(screen.getByText('Solo la ves tú')).toBeDefined();
    expect(keysOf(sent)).toEqual([WITHDRAW]);
  });

  it('says how it is when it could not be made private', async () => {
    openInBrowser(`/recipes/${ID}`, { ...WELL, [read]: json(PUBLIC), [WITHDRAW]: offline });
    await screen.findByText('Pública');
    press(HIDE);
    confirm();
    expect(
      await screen.findByText(
        /no se ha podido hacer privada la receta: todavía la puede ver cualquiera\./,
      ),
    ).toBeDefined();
    expect(screen.getByText('La puede ver cualquiera')).toBeDefined();
  });

  it('says that it is gone when another tab deleted it', async () => {
    openInBrowser(`/recipes/${ID}`, {
      ...WELL,
      [read]: json(PUBLIC),
      [WITHDRAW]: refusal(404, 'RECIPE_NOT_FOUND'),
      [`GET /public/recipes/${ID}`]: refusal(404, 'RECIPE_NOT_FOUND'),
    });
    await screen.findByText('Pública');
    press(HIDE);
    confirm();
    expect(await screen.findByText('Receta no disponible')).toBeDefined();
  });

  it('copies its address, and says when it could not', async () => {
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValue(new Error('x'));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    openInBrowser(`/recipes/${ID}`, { ...WELL, [read]: json(PUBLIC) });
    await screen.findByText('Pública');

    press('Copiar el enlace');
    expect(await screen.findByText(/enlace copiado\./)).toBeDefined();
    expect(writeText).toHaveBeenCalledExactlyOnceWith(`${window.location.origin}/recipes/${ID}`);
    press('Copiar el enlace');
    expect(await screen.findByText(/no se ha podido copiar el enlace\./)).toBeDefined();
    expect(screen.queryByText(/enlace copiado\./)).toBeNull();
  });
});

describe('what «Mis recetas» says of a recipe', () => {
  const row = { id: ID, title: 'Croquetas', totalMinutes: null, difficulty: null, hasSteps: true };
  const rows = json({
    recipes: [
      { ...row, photo: null, published: true },
      { ...row, id: 'other', photo: null, published: false },
    ],
    next: null,
    total: 2,
  });

  it('marks the public ones, and only them', async () => {
    openInBrowser('/recipes', { 'GET /recipes': rows });
    const [first, second] = await screen.findAllByRole('listitem');
    expect(first?.textContent).toContain('Pública');
    expect(second?.textContent).not.toMatch(/Pública|Privada/);
  });

  it.each([
    [null, 'Croquetas', 'tienes una receta sin guardar, «Croquetas».', 'Descartarla'],
    [null, '', 'tienes una receta sin guardar.', 'Descartarla'],
    [ID, 'Croquetas', 'tienes cambios sin guardar en «Croquetas».', 'Descartar los cambios'],
    [ID, ' ', 'tienes cambios sin guardar en una receta.', 'Descartar los cambios'],
  ])(
    'tells a new one that waits from changes that wait (%s, «%s»)',
    async (id, named, text, discard) => {
      keepUnsaved(ANA, { key: 'a', recipeId: id, draft: { ...emptyDraft(), title: named } });
      openInBrowser('/recipes', { 'GET /recipes': rows });
      await screen.findAllByRole('listitem');
      expect(document.body.textContent).toContain(text);
      expect(document.body.textContent).not.toMatch(/La foto/);
      press(discard);
      expect(unsavedRecipes(ANA)).toEqual([]);
    },
  );
});

// Leaving by another way while it publishes does not undo what the person asked for.
it('finishes what was asked for when the person leaves', async () => {
  const { sent } = await reviewSaved();
  fireEvent.click(box());
  press('Publicar receta');
  await back('Croquetas');
  await waitFor(() => {
    expect(keysOf(sent)).toEqual([PUBLISH]);
  });
});
