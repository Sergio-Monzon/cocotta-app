import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearRecipeNotice } from '../../../src/features/recipes/recipe-handover';
import { draftOf } from '../../../src/features/recipes/recipe-draft';
import { keepUnsaved, unsavedRecipes } from '../../../src/features/recipes/unsaved-recipes';
import { addMilk, ANA, button, ID, json, openForm, press, SAVED, write } from './recipe-form-page';

// The photo in the form of a recipe (G2 § 16, rc7; D-PHOTOS), as a person chooses it and sends it.

const PREVIEW = 'blob:http://localhost/preview';
const STORED = { large: 'https://photos.test/large.webp', small: 'https://photos.test/small.webp' };
const PHOTO = `/recipes/${ID}/photo`;

const ALT = 'Qué se ve en la foto (opcional)';
const CHANGED = /has cambiado la foto\. Revisa que la descripción siga valiendo\./;

const revoke = vi.fn();

beforeEach(() => {
  localStorage.clear();
  revoke.mockClear();
  clearRecipeNotice();
  localStorage.clear();
  vi.stubGlobal('scrollTo', vi.fn());
  // jsdom has neither.
  URL.createObjectURL = vi.fn(() => PREVIEW);
  URL.revokeObjectURL = revoke;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const jpeg = (bytes = 'a photo', type = 'image/jpeg') =>
  new File([bytes], 'croquetas.jpg', { type });

/** Chooses a file as the dialog of the device does, which the page cannot open by itself. */
function choose(file: File) {
  const field = document.querySelector<HTMLInputElement>('input[type="file"]');
  fireEvent.change(field as HTMLInputElement, { target: { files: [file] } });
}

/** The photo of the form, which has an empty name until its author describes it. */
const photo = () => document.querySelector('form img')?.getAttribute('src');

async function newRecipe(answers = {}) {
  const page = openForm('/recipes/new', { [`PUT ${PHOTO}`]: json(SAVED), ...answers });
  write('Título', 'Croquetas');
  await addMilk();
  return page;
}

describe('choosing a photo', () => {
  it('opens the files of the device with the only three formats that the API takes', () => {
    openForm('/recipes/new');
    const field = document.querySelector<HTMLInputElement>('input[type="file"]');
    const opened = vi.spyOn(field as HTMLInputElement, 'click');

    press('Elegir una foto');

    expect(opened).toHaveBeenCalledOnce();
    expect(field?.accept).toBe('image/jpeg,image/png,image/webp');
  });

  // D-NOPHOTO: before the button, so that it is read before deciding.
  it('says how the recipe looks without one, only while it has none', () => {
    openForm('/recipes/new');
    const help = screen.getByText(
      'Si no añades una foto, tu receta se verá con el dibujo de un plato vacío.',
    );
    expect(
      help.compareDocumentPosition(button('Elegir una foto')) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    choose(jpeg());

    expect(help.isConnected).toBe(false);
  });

  // Whoever does not see it knows that it is there, also before saying anything of it.
  it('shows it before it is sent, with the name that its page would give it', () => {
    openForm('/recipes/new');
    choose(jpeg());
    expect(photo()).toBe(PREVIEW);
    expect(screen.getByRole('img', { name: 'Foto de la receta' })).toBeDefined();

    write('Título', ' Croquetas ');

    expect(screen.getByRole('img', { name: 'Foto de la receta: Croquetas' })).toBeDefined();
  });

  it('keeps the focus on the button that chose it, which now changes it', () => {
    openForm('/recipes/new');
    button('Elegir una foto').focus();

    choose(jpeg());

    expect(document.activeElement).toBe(button('Cambiar la foto'));
  });

  it('asks what it shows only to whoever wants to say it', () => {
    const { sent } = openForm('/recipes/new');
    expect(screen.queryByRole('button', { name: 'Describir la foto' })).toBeNull();
    choose(jpeg());
    expect(screen.queryByLabelText(ALT)).toBeNull();

    press('Describir la foto');

    expect(document.activeElement).toBe(screen.getByLabelText(ALT));
    expect(screen.queryByRole('button', { name: 'Describir la foto' })).toBeNull();
    write(ALT, 'Un plato');
    expect(screen.getByRole('img', { name: 'Un plato' })).toBeDefined();
    expect(sent).toEqual([]);
    // Emptied, it is still there to write in.
    write(ALT, '');
    expect(screen.getByLabelText(ALT)).toBeDefined();
  });

  // Until now, a photo could keep the words of the one before it.
  it('asks to look again at what was said of another photo, until someone does', () => {
    openForm('/recipes/new');
    choose(jpeg());
    press('Describir la foto');
    write(ALT, 'Un plato');
    expect(screen.queryByText(CHANGED)).toBeNull();

    URL.createObjectURL = () => 'blob:http://localhost/another';
    choose(jpeg('another'));

    expect(screen.getByText(CHANGED)).toBeDefined();
    expect(screen.getByLabelText<HTMLInputElement>(ALT).value).toBe('Un plato');
    write(ALT, 'Una fuente');
    expect(screen.queryByText(CHANGED)).toBeNull();
  });

  it('takes out with a photo what was said of it', () => {
    openForm('/recipes/new');
    choose(jpeg());
    press('Describir la foto');
    write(ALT, 'Un plato');

    press('Quitarla');
    choose(jpeg());

    expect(screen.getByRole('img', { name: 'Foto de la receta' })).toBeDefined();
    expect(button('Describir la foto')).toBeDefined();
  });

  it('takes it out, and gives the focus to the button that chooses another', () => {
    openForm('/recipes/new');
    choose(jpeg());

    press('Quitarla');

    expect(photo()).toBeUndefined();
    expect(document.activeElement).toBe(button('Elegir una foto'));
    expect(revoke).toHaveBeenCalledWith(PREVIEW);
  });

  it.each([
    ['a file of another type', jpeg('x', 'image/heic'), /ese archivo no vale/],
    ['one of more than 10 MB', jpeg('x'.repeat(10 * 1024 * 1024 + 1)), /pesa más de 10 MB/],
  ])('refuses %s before it is sent, and keeps none', (_, file, text) => {
    openForm('/recipes/new');

    choose(file);

    expect(screen.getByText(text)).toBeDefined();
    expect(photo()).toBeUndefined();
    choose(jpeg());
    expect(screen.queryByText(text)).toBeNull();
  });

  it('lets the API decide about a file whose type the device does not know', () => {
    openForm('/recipes/new');
    choose(jpeg('x', ''));
    expect(photo()).toBe(PREVIEW);
  });

  it('says that it cannot be opened when the browser cannot show it', () => {
    openForm('/recipes/new');
    choose(jpeg());

    fireEvent.error(document.querySelector('form img') as HTMLImageElement);

    expect(screen.getByText(/no hemos podido abrir esa foto/)).toBeDefined();
    expect(photo()).toBeUndefined();
  });
});

describe('saving a recipe with its photo', () => {
  it('sends the recipe and then the photo, as the file that it is', async () => {
    const { sent, location } = await newRecipe();
    choose(jpeg('the bytes'));

    press('Guardar como privada');

    await screen.findByText(/receta guardada\./);
    expect(sent.map(({ key }) => key)).toEqual(['POST /recipes', `PUT ${PHOTO}`]);
    expect(sent[1]?.body).toEqual({ type: 'application/octet-stream', text: 'the bytes' });
    expect(location.history).toEqual([`/recipes/${ID}`]);
  });

  it('sends no photo when there is none to change', async () => {
    const { sent } = await newRecipe();
    press('Guardar como privada');
    await screen.findByText(/receta guardada\./);
    expect(sent).toHaveLength(1);
  });

  // The recipe must not be saved twice, nor the person think that it is lost.
  it('says that only the photo failed, and then changes the recipe that it already saved', async () => {
    let fails = true;
    const { sent } = await newRecipe({
      [`PUT ${PHOTO}`]: (request: Request) =>
        (fails ? json({ statusCode: 503, code: 'PHOTO_BUSY' }, 503) : json(SAVED))(request),
    });
    choose(jpeg());
    press('Guardar como privada');
    expect(
      await screen.findByText(/la receta está guardada, pero la foto no se ha podido subir/),
    ).toBeDefined();
    expect(photo()).toBe(PREVIEW);

    fails = false;
    press('Guardar como privada');

    await screen.findByText(/receta guardada\./);
    expect(sent.map(({ key }) => key)).toEqual([
      'POST /recipes',
      `PUT ${PHOTO}`,
      `PUT /recipes/${ID}`,
      `PUT ${PHOTO}`,
    ]);
  });

  it.each([
    ['PHOTO_FORMAT_UNSUPPORTED', 415, /ese archivo no vale/],
    ['PHOTO_TOO_LARGE', 413, /pesa más de 10 MB/],
    ['PHOTO_UNREADABLE', 422, /no hemos podido abrir esa foto/],
    ['PHOTOS_DAILY_FULL', 429, /ya has subido 100 fotos en las últimas 24 horas/],
  ])('says what is wrong with the photo when the API answers %s', async (code, status, text) => {
    await newRecipe({ [`PUT ${PHOTO}`]: json({ statusCode: status, code }, status) });
    choose(jpeg());

    press('Guardar como privada');

    expect(await screen.findByText(text)).toBeDefined();
    expect(screen.getByText(/la receta está guardada/)).toBeDefined();
  });

  // D-RATELIMIT: the time on the clock of the device at which one more place frees.
  it('says at what time one more photo can be stored', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 22, 10, 0, 0));
    await newRecipe({
      [`PUT ${PHOTO}`]: json({ statusCode: 429, code: 'PHOTOS_DAILY_FULL' }, 429, {
        'retry-after': '3570',
      }),
    });
    choose(jpeg());

    press('Guardar como privada');

    expect(await screen.findByText(/Podrás subir otra a partir de las 11:00\./)).toBeDefined();
    vi.useRealTimers();
  });

  it('says it when there is no network for the photo', async () => {
    await newRecipe({ [`PUT ${PHOTO}`]: () => Promise.reject(new TypeError('x')) });
    choose(jpeg());
    press('Guardar como privada');
    expect(await screen.findByText(/la foto no se ha podido subir/)).toBeDefined();
  });
});

describe('the photo that a recipe already has', () => {
  const withPhoto = { ...SAVED, photo: STORED };
  const answers = {
    [`GET /recipes/${ID}`]: json(withPhoto),
    [`PUT /recipes/${ID}`]: json(withPhoto),
    [`DELETE ${PHOTO}`]: () => Promise.resolve(new Response(null, { status: 204 })),
  };

  it('stays when nobody touches it, also if its link has expired', async () => {
    const { sent } = openForm(`/recipes/${ID}/edit`, answers);
    await waitFor(() => {
      expect(photo()).toBe(STORED.large);
    });
    fireEvent.error(document.querySelector('form img') as HTMLImageElement);
    expect(screen.queryByText(/no hemos podido abrir/)).toBeNull();
    expect(button('Cambiar la foto')).toBeDefined();

    press('Guardar la receta');

    await screen.findByText(/receta guardada\./);
    expect(sent.map(({ key }) => key)).toEqual([`PUT /recipes/${ID}`]);
  });

  it('says that it could not be taken out, and nothing of sending one', async () => {
    openForm(`/recipes/${ID}/edit`, { ...answers, [`DELETE ${PHOTO}`]: json({}, 503) });
    await screen.findByLabelText('Título');
    press('Quitarla');
    press('Guardar la receta');
    expect(await screen.findByText(/pero la foto no se ha podido quitar/)).toBeDefined();
    expect(screen.queryByText(/no se ha podido subir/)).toBeNull();
  });

  it('has its description open, and saves none once the photo goes', async () => {
    const { sent } = openForm(`/recipes/${ID}/edit`, answers);
    expect((await screen.findByLabelText<HTMLInputElement>(ALT)).value).toBe('Un plato');

    press('Quitarla');
    press('Guardar la receta');

    await screen.findByText(/receta guardada\./);
    expect(sent[0]?.body).toMatchObject({ photoAlt: '' });
  });

  // The photo is still there until it is saved, and so is what was said of it.
  it('keeps its description when the person takes it out and then leaves', async () => {
    openForm(`/recipes/${ID}/edit`, answers);
    await screen.findByLabelText('Título');

    press('Quitarla');

    expect(unsavedRecipes(ANA)).toEqual([]);
  });

  it('does not come back when the one chosen in its place cannot be opened', async () => {
    openForm(`/recipes/${ID}/edit`, answers);
    await screen.findByLabelText('Título');
    press('Quitarla');
    choose(jpeg());

    fireEvent.error(document.querySelector('form img') as HTMLImageElement);

    expect(screen.getByText(/no hemos podido abrir esa foto/)).toBeDefined();
    expect(photo()).toBeUndefined();
  });

  it('comes back, with its description, when the person discards the changes', async () => {
    keepUnsaved(ANA, {
      key: ID,
      recipeId: ID,
      draft: { ...draftOf(SAVED), title: 'Otra' },
    });
    const { sent } = openForm(`/recipes/${ID}/edit`, answers);
    await screen.findByLabelText('Título');
    press('Quitarla');

    press('Descartar los cambios');

    expect(photo()).toBe(STORED.large);
    press('Guardar la receta');
    await screen.findByText(/receta guardada\./);
    expect(sent).toMatchObject([{ key: `PUT /recipes/${ID}`, body: { photoAlt: 'Un plato' } }]);
  });

  it('goes only once the recipe is saved', async () => {
    const { sent } = openForm(`/recipes/${ID}/edit`, answers);
    await screen.findByLabelText('Título');
    press('Quitarla');
    expect(sent).toEqual([]);

    press('Guardar la receta');

    await screen.findByText(/receta guardada\./);
    expect(sent.map(({ key }) => key)).toEqual([`PUT /recipes/${ID}`, `DELETE ${PHOTO}`]);
  });
});
