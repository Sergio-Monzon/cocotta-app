import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CODES } from '../../../src/shared/errors/codes';
import {
  button,
  choose,
  ID,
  inSheet,
  json,
  LIST,
  lookFor,
  openForm,
  press,
  SAVED,
  sheet,
  write,
  writeInSheet,
} from './recipe-form-page';

// The ingredients of the form and their sheet (G2 § 16, rc10 and rc11), as a person uses them.

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const QUANTITY = 'Cantidad (opcional)';

describe('looking for an ingredient (rc10)', () => {
  it('finds it in the list, and offers the text as it is when the list does not have it', async () => {
    openForm('/recipes/new');
    press('Añadir un ingrediente');
    lookFor('jamón');

    const options = await within(sheet()).findAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual([
      'Jamón cocidoTambién «Jamón york»',
      'Usar «jamón»Luego podrás indicar sus alérgenos',
    ]);
    expect(within(sheet()).getByText('1 ingrediente')).toBeDefined();
  });

  // D-ALLERGENLOCK: nothing offers to leave out what an ingredient of the list contains.
  it('does not offer as it is a name that the list has', async () => {
    openForm('/recipes/new');
    press('Añadir un ingrediente');
    lookFor(' LECHE ');

    expect(await within(sheet()).findAllByRole('option')).toHaveLength(1);
  });

  it('does not offer it before the list has answered', async () => {
    openForm('/recipes/new', { 'GET /ingredients': () => new Promise(() => undefined) });
    press('Añadir un ingrediente');
    lookFor('leche');

    expect(await within(sheet()).findByText(/buscando…/)).toBeDefined();
    expect(within(sheet()).queryByRole('option')).toBeNull();
  });

  it('asks nothing with nothing written, and shows nothing once it is cleared', async () => {
    openForm('/recipes/new');
    press('Añadir un ingrediente');
    lookFor('leche');
    await within(sheet()).findByRole('option');

    lookFor('  ');

    expect(within(sheet()).queryByRole('option')).toBeNull();
    expect(within(sheet()).queryByText(/ingrediente de la lista/)).toBeNull();
  });

  it.each([
    ['the API fails', json({}, 503), 0],
    ['there is no network', () => Promise.reject(new TypeError('x')), 0],
    ['the answer is outside the contract', json({ ingredients: [{}] }), 1],
  ] as const)('lets go on with what is written when %s', async (_, answer, bugs) => {
    const { reportError } = openForm('/recipes/new', { 'GET /ingredients': answer });
    press('Añadir un ingrediente');
    lookFor('pan candeal');
    expect(
      await within(sheet()).findByText(
        /no hemos podido buscar\. Puedes usar lo que has escrito\.$/,
      ),
    ).toBeDefined();
    fireEvent.click(within(sheet()).getByRole('option', { name: /^Usar «pan candeal»/ }));
    fireEvent.click(inSheet('Añadir'));

    expect(button('Cambiar pan candeal')).toBeDefined();
    expect(screen.getByText('No está en la lista de Cocotta')).toBeDefined();
    expect(reportError).toHaveBeenCalledTimes(bugs);
    if (bugs > 0) {
      expect(reportError.mock.calls[0]?.[0]).toMatchObject({ code: CODES.API_CONTRACT_MISMATCH });
    }
  });

  it('only listens to the last search', async () => {
    const answers: ((response: Response) => void)[] = [];
    openForm('/recipes/new', {
      'GET /ingredients': () => new Promise((resolve) => answers.push(resolve)),
    });
    press('Añadir un ingrediente');
    lookFor('lec');
    await waitFor(() => {
      expect(answers).toHaveLength(1);
    });
    lookFor('harina');
    await waitFor(() => {
      expect(answers).toHaveLength(2);
    });
    answers[1]?.(Response.json({ ingredients: [LIST[1]] }));
    await within(sheet()).findByRole('option', { name: 'Harina de trigo' });

    answers[0]?.(Response.json({ ingredients: [LIST[0]] }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(within(sheet()).queryByRole('option', { name: 'Leche' })).toBeNull();
  });
});

describe('how much of it (rc11)', () => {
  it.each([
    ['dos', '', /escribe un número mayor que 0/],
    ['', 'g', /escribe la cantidad o deja la unidad vacía/],
  ])('refuses the quantity «%s» with the unit «%s»', async (quantity, unit, text) => {
    openForm('/recipes/new');
    press('Añadir un ingrediente');
    await choose('leche', /^Leche/);
    const field = within(sheet()).getByLabelText(QUANTITY);
    expect(document.activeElement).toBe(field);
    writeInSheet(QUANTITY, quantity);
    writeInSheet('Unidad', unit);
    inSheet('Añadir').focus();

    fireEvent.click(inSheet('Añadir'));

    expect(within(sheet()).getByText(text)).toBeDefined();
    expect(document.activeElement).toBe(field);
  });

  it('takes no quantity «al gusto», also when one was written', async () => {
    const { sent } = openForm('/recipes/new');
    write('Título', 'Croquetas');
    press('Añadir un ingrediente');
    await choose('leche', /^Leche/);
    writeInSheet(QUANTITY, '3');
    writeInSheet('Unidad', 'to_taste');
    const field = within(sheet()).getByLabelText<HTMLInputElement>(QUANTITY);
    expect(field.value).toBe('');
    expect(field.readOnly).toBe(true);
    fireEvent.click(inSheet('Añadir'));
    expect(screen.getByText('leche al gusto')).toBeDefined();

    press('Guardar como privada');
    await waitFor(() => {
      expect(sent[0]?.body).toMatchObject({
        ingredients: [{ name: 'leche', quantity: null, unit: 'to_taste', note: '' }],
      });
    });
  });

  // What it has is in its name: «pan con nueces» is an ingredient of its own, and never a bread with a
  // note, which nothing reads to know its allergens (T6e).
  it('changes the name to say what else it has, and keeps the rest', async () => {
    const { sent } = openForm('/recipes/new');
    write('Título', 'Torrijas');
    press('Añadir un ingrediente');
    await choose('leche', /^Leche/);
    writeInSheet(QUANTITY, '2');
    writeInSheet('Unidad', 'l');
    writeInSheet('Nota (opcional)', 'del día anterior');

    const change = inSheet('Cambiar ingrediente: Leche');
    expect(change.textContent).toBe('Cambiar');
    fireEvent.click(change);

    expect(within(sheet()).getByRole('heading', { name: 'Cambiar ingrediente' })).toBeDefined();
    const field = within(sheet()).getByRole<HTMLInputElement>('combobox');
    expect(document.activeElement).toBe(field);
    // After what is written, to go on writing.
    expect([field.value, field.selectionStart, field.selectionEnd]).toEqual(['leche', 5, 5]);

    await choose('leche con nueces', /^Usar «leche con nueces»/);
    // The title says what was chosen, and the keyboard of a phone stays away.
    expect(document.activeElement).toBe(
      within(sheet()).getByRole('heading', { name: 'Leche con nueces' }),
    );
    fireEvent.click(inSheet('Añadir'));
    press('Guardar como privada');
    await waitFor(() => {
      expect(sent[0]?.body).toMatchObject({
        ingredients: [
          { name: 'leche con nueces', quantity: 2, unit: 'l', note: 'del día anterior' },
        ],
      });
    });
  });

  it('says in the note where to write what else it has, only for one of the list', async () => {
    openForm('/recipes/new');
    press('Añadir un ingrediente');
    await choose('leche', /^Leche/);
    const note = () => within(sheet()).getByLabelText('Nota (opcional)');
    const help = within(sheet()).getByText('¿Lleva otro alimento? Cambia el ingrediente.');
    expect(note().getAttribute('aria-describedby')).toBe(help.id);

    fireEvent.click(inSheet('Cambiar ingrediente: Leche'));
    await choose('pan candeal', /^Usar/);

    expect(within(sheet()).queryByText(/¿Lleva otro alimento\?/)).toBeNull();
    expect(note().getAttribute('aria-describedby')).toBeNull();
  });

  it('says with the quantity, which takes the focus, of what it is', async () => {
    openForm('/recipes/new');
    press('Añadir un ingrediente');
    expect(within(sheet()).getByRole('heading', { name: 'Añadir un ingrediente' })).toBeDefined();
    await choose('leche', /^Leche/);

    const field = within(sheet()).getByLabelText(QUANTITY);
    expect(document.activeElement).toBe(field);
    const title = within(sheet()).getByRole('heading', { name: 'Leche' });
    expect(field.getAttribute('aria-describedby')).toBe(title.id);

    fireEvent.click(inSheet('Añadir y buscar otro'));
    expect(within(sheet()).getByRole('heading', { name: 'Añadir un ingrediente' })).toBeDefined();
  });

  it('adds one and goes on to look for another', async () => {
    openForm('/recipes/new');
    press('Añadir un ingrediente');
    await choose('leche', /^Leche/);
    fireEvent.click(inSheet('Añadir y buscar otro'));

    expect(within(sheet()).getByRole<HTMLInputElement>('combobox').value).toBe('');
    await choose('harina', /^Harina/);
    fireEvent.click(inSheet('Añadir'));

    expect(button('Cambiar leche')).toBeDefined();
    expect(button('Cambiar harina de trigo')).toBeDefined();
  });

  it('adds nothing when the sheet is closed', async () => {
    openForm('/recipes/new');
    press('Añadir un ingrediente');
    await choose('leche', /^Leche/);
    fireEvent.click(inSheet('Cerrar'));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cambiar leche' })).toBeNull();
    // And it opens again from nothing.
    press('Añadir un ingrediente');
    expect(within(sheet()).getByRole<HTMLInputElement>('combobox').value).toBe('');
  });
});

describe('the ingredients of the recipe (rc7)', () => {
  it('changes one in its place, also for another ingredient', async () => {
    openForm(`/recipes/${ID}/edit`);
    await screen.findByLabelText('Título');
    press('Cambiar leche');
    expect(within(sheet()).getByRole('heading', { name: 'Leche' })).toBeDefined();
    expect(within(sheet()).getByLabelText<HTMLInputElement>(QUANTITY).value).toBe('1');
    expect(within(sheet()).queryByRole('button', { name: 'Añadir y buscar otro' })).toBeNull();

    fireEvent.click(inSheet('Cambiar ingrediente: Leche'));
    expect(within(sheet()).getByRole<HTMLInputElement>('combobox').value).toBe('leche');
    await choose('harina', /^Harina/);
    fireEvent.click(inSheet('Guardar'));

    const list = screen.getAllByRole('button', { name: /^Cambiar / });
    expect(list[0]).toBe(button('Cambiar harina de trigo'));
    expect(list[1]).toBe(button('Cambiar pan'));
    expect(list).toHaveLength(2);
    expect(screen.getByText(/de harina de trigo/).textContent).toContain('1 l');
  });

  it('never loses the focus when one goes: the next one, or the button that adds them', async () => {
    openForm(`/recipes/${ID}/edit`);
    await screen.findByLabelText('Título');

    press('Quitar leche');
    expect(document.activeElement).toBe(button('Cambiar pan'));
    press('Quitar pan');
    expect(document.activeElement).toBe(button('Añadir un ingrediente'));
  });

  it('takes 50, and says why not one more', async () => {
    const ingredients = Array.from({ length: 50 }, () => SAVED.ingredients[0]);
    openForm(`/recipes/${ID}/edit`, { [`GET /recipes/${ID}`]: json({ ...SAVED, ingredients }) });
    await screen.findByLabelText('Título');
    expect(screen.queryByText(/admite 50 ingredientes/)).toBeNull();

    press('Añadir un ingrediente');

    expect(screen.getByText(/una receta admite 50 ingredientes como mucho/)).toBeDefined();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
