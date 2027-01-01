import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MarkRecipe } from '../../../src/features/marks/mark-recipe';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import { settle } from '../../shared/session/fake-identity';
import { api, json, offline, refusal, type Answer } from '../collections/collections-page';

// Marking a recipe as cooked from its page (S6 and S8 of M5; f2, f5 and f7 of its sketches).

const GET = 'GET /recipes/pollo/marks';
const POST = 'POST /recipes/pollo/marks';
const DELETE = 'DELETE /recipes/pollo/marks/2027-01-01';
const API = 'http://api.test';
const TODAY = '2027-01-01';
const unmarked = json({ day: null });
const marked = json({ day: TODAY });
const added = json({ day: TODAY, level: null }, 201);
const withdrawn: Answer = () => Promise.resolve(new Response(null, { status: 204 }));

async function open(answers: Record<string, Answer>) {
  const { client, ...rest } = api(answers);
  render(
    <AppIntlProvider>
      <MarkRecipe
        recipeId="pollo"
        title="Pollo al curry"
        client={client}
        reportError={rest.reportError}
      />
    </AppIntlProvider>,
  );
  await act(settle);
  return { ...rest, answers };
}

const button = () => screen.queryByRole('button', { name: 'Marcar como cocinada' });
const press = async () => {
  const mark = button();
  if (mark === null) throw new Error('No button');
  mark.focus();
  fireEvent.click(mark);
  await act(settle);
};
const markedToday = () => screen.queryByText('Marcada hoy como cocinada')?.closest('p') ?? null;
/** The message of the celebration, which is not only its texts for the eye. */
const celebration = () => screen.queryByRole('group', { name: '¡Hecho! Marcada como cocinada' });
const card = () => celebration()?.parentElement?.parentElement;
const undo = () => screen.queryByRole('button', { name: 'Deshacer la marca de cocinada' });
const remove = () =>
  screen.queryByRole('button', { name: 'Quitar la marca de hoy de Pollo al curry' });
/** The person leaves the page and comes back to it, as on a phone. */
const comeBack = async () => {
  document.dispatchEvent(new Event('visibilitychange'));
  await act(settle);
};

const scrolled = vi.fn<(options: ScrollIntoViewOptions) => void>();
beforeEach(() => {
  scrolled.mockClear();
  // jsdom has no layout.
  Element.prototype.scrollIntoView = scrolled;
});

afterEach(() => {
  delete document.documentElement.dataset.motion;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('what the page knows of today', () => {
  it('offers marking a recipe that is not marked today', async () => {
    await open({ [GET]: unmarked });
    expect(button()).not.toBeNull();
    expect(markedToday()).toBeNull();
  });

  it('says that it is already marked today, and does not offer it again', async () => {
    await open({ [GET]: marked });
    expect(markedToday()).not.toBeNull();
    expect(button()).toBeNull();
    // Nobody did anything: the focus stays where it was.
    expect(document.activeElement).toBe(document.body);
  });

  it('offers nothing until it knows, so that the button never turns into something else', async () => {
    await open({ [GET]: () => new Promise(() => undefined) });
    expect(button()).toBeNull();
    expect(markedToday()).toBeNull();
  });

  it('offers it when it could not know: the API decides', async () => {
    await open({ [GET]: offline });
    expect(button()).not.toBeNull();
    expect(screen.getByRole('alert').textContent).toBe('');
  });

  it('asks again when the person comes back to the page, where the day may be another', async () => {
    const { answers } = await open({ [GET]: marked });
    answers[GET] = unmarked;
    await comeBack();
    expect(button()).not.toBeNull();
  });

  it('asks nothing when the page is hidden', async () => {
    const { sent } = await open({ [GET]: marked });
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    await comeBack();
    expect(sent(GET)).toHaveLength(1);
  });

  it('keeps what it knew when it cannot ask again', async () => {
    const { answers } = await open({ [GET]: marked });
    answers[GET] = offline;
    await comeBack();
    expect(markedToday()).not.toBeNull();
  });
});

describe('marking', () => {
  // f3
  it('celebrates it briefly, with the focus on what it says', async () => {
    const { sent } = await open({ [GET]: unmarked, [POST]: added });
    await press();
    expect(sent(POST)).toHaveLength(1);
    expect(button()).toBeNull();
    expect(celebration()).not.toBeNull();
    expect(document.activeElement).toBe(celebration());
    expect(markedToday()).toBeNull();
    // It takes the focus, and is not said twice.
    expect(screen.getByRole('status').textContent).toBe('');
    expect(card()?.querySelector('[viewBox="0 0 200 200"]')).not.toBeNull();
  });

  it.each([
    ['full', 'smooth'],
    ['reduce', 'instant'],
  ] as const)('brings the whole card into sight, with the motion %s', async (motion, behavior) => {
    document.documentElement.dataset.motion = motion;
    await open({ [GET]: unmarked, [POST]: added });
    await press();
    expect(scrolled).toHaveBeenCalledExactlyOnceWith({ block: 'nearest', behavior });
    expect(scrolled.mock.contexts[0]).toBe(card());
  });

  it('keeps celebrating when the person comes back the same day, and not another one', async () => {
    const { answers } = await open({ [GET]: unmarked, [POST]: added });
    await press();
    answers[GET] = marked;
    await comeBack();
    expect(celebration()).not.toBeNull();
    answers[GET] = unmarked;
    await comeBack();
    expect(celebration()).toBeNull();
    expect(button()).not.toBeNull();
  });

  it('marks it once when it is pressed twice', async () => {
    const { sent } = await open({ [GET]: unmarked, [POST]: added });
    fireEvent.click(button() as HTMLElement);
    fireEvent.click(button() as HTMLElement);
    await act(settle);
    expect(sent(POST)).toHaveLength(1);
  });

  it('is no error that it was already marked, as in another tab', async () => {
    await open({ [GET]: unmarked, [POST]: refusal('RECIPE_ALREADY_MARKED', 409) });
    await press();
    expect(document.activeElement).toBe(markedToday());
    expect(celebration()).toBeNull();
    expect(screen.getByRole('alert').textContent).toBe('');
  });

  it('says that it is marking only when it takes long', async () => {
    let answer: () => void = () => undefined;
    await open({
      [GET]: unmarked,
      [POST]: () =>
        new Promise((resolve) => (answer = () => void added(new Request(API)).then(resolve))),
    });
    vi.useFakeTimers();
    fireEvent.click(button() as HTMLElement);
    act(() => void vi.advanceTimersByTime(399));
    expect(screen.queryByText(/marcando la receta…/)).toBeNull();
    act(() => void vi.advanceTimersByTime(1));
    expect(screen.getByRole('status').textContent).toBe('Info: marcando la receta…');
    expect(button()?.getAttribute('aria-disabled')).toBe('true');
    vi.useRealTimers();
    await act(settle);

    answer();
    await screen.findByText('¡Hecho!');
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('is not undone by an answer that was asked for before', async () => {
    let answer: () => void = () => undefined;
    const { answers } = await open({ [GET]: unmarked, [POST]: added });
    answers[GET] = () =>
      new Promise((resolve) => (answer = () => void unmarked(new Request(API)).then(resolve)));
    await comeBack();
    await press();
    answer();
    await act(settle);
    expect(celebration()).not.toBeNull();
  });

  it.each([
    ['sin conexión. Vuelve a intentarlo cuando tengas conexión.', offline],
    [
      'esta cuenta ya tiene 15 marcas hoy, el máximo al día, contando las quitadas. Mañana podrás marcar más.',
      refusal('MARKS_DAILY_FULL', 429),
    ],
    ['esta receta ya no está disponible.', refusal('RECIPE_NOT_FOUND', 404)],
    ['vas muy rápido. Espera un minuto y vuelve a intentarlo.', refusal('REQUESTS_TOO_FAST', 429)],
    [
      'algo ha fallado por nuestra parte. Vuelve a intentarlo en un rato.',
      refusal('INTERNAL_ERROR', 500),
    ],
  ])('says why it could not, and leaves the button with the focus: %s', async (text, failed) => {
    const { answers, reportError } = await open({ [GET]: unmarked, [POST]: failed });
    await press();
    expect(screen.getByRole('alert').textContent).toBe(`Error: ${text}`);
    expect(document.activeElement).toBe(button());
    expect(reportError).not.toHaveBeenCalled();

    answers[POST] = added;
    await press();
    expect(celebration()).not.toBeNull();
    expect(screen.getByRole('alert').textContent).toBe('');
  });

  it('forgets why it could not when the person comes back and the API answers', async () => {
    await open({ [GET]: unmarked, [POST]: refusal('MARKS_DAILY_FULL', 429) });
    await press();
    await comeBack();
    expect(screen.getByRole('alert').textContent).toBe('');
    expect(button()).not.toBeNull();
  });

  it('reports an answer outside the contract, with its code alone', async () => {
    const { reportError } = await open({ [GET]: unmarked, [POST]: json({ day: 1 }, 201) });
    await press();
    expect(screen.getByRole('alert').textContent).toMatch(/algo ha fallado por nuestra parte/);
    expect(reportError).toHaveBeenCalledExactlyOnceWith(
      new CodedError(CODES.API_CONTRACT_MISMATCH),
    );
  });
});

describe('withdrawing the mark that was just made', () => {
  /** Marks it and waits until «Deshacer» answers. */
  async function openCelebrated(answers: Record<string, Answer>) {
    const opened = await open({ [GET]: unmarked, [POST]: added, ...answers });
    // Only the clock, so that the answers arrive on their own.
    vi.useFakeTimers({ toFake: ['performance'] });
    await press();
    vi.advanceTimersByTime(500);
    return opened;
  }
  const pressUndo = async () => {
    const button = undo();
    if (button === null) throw new Error('No «Deshacer»');
    button.focus();
    fireEvent.click(button);
    await act(settle);
  };

  // f6
  it('offers the button again, with the focus, and says that the mark is gone', async () => {
    const { sent } = await openCelebrated({ [DELETE]: withdrawn });
    await pressUndo();
    expect(sent(DELETE)).toHaveLength(1);
    expect(celebration()).toBeNull();
    expect(undo()).toBeNull();
    expect(document.activeElement).toBe(button());
    expect(screen.getByRole('status').textContent).toBe('Info: hemos quitado la marca.');
    const shown = scrolled.mock.contexts.at(-1) as Element;
    expect(shown.contains(screen.getByRole('status'))).toBe(true);
  });

  it('can be marked again, and celebrates it again', async () => {
    const { sent } = await openCelebrated({ [DELETE]: withdrawn });
    await pressUndo();
    vi.advanceTimersByTime(500);
    await press();
    expect(sent(POST)).toHaveLength(2);
    expect(celebration()).not.toBeNull();
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('ignores the second tap of a double one, when marking and when withdrawing', async () => {
    const { sent } = await open({ [GET]: unmarked, [POST]: added, [DELETE]: withdrawn });
    vi.useFakeTimers({ toFake: ['performance'] });
    await press();
    await pressUndo();
    expect(sent(DELETE)).toHaveLength(0);
    expect(celebration()).not.toBeNull();
    // It is not shown as inactive.
    expect(undo()?.getAttribute('aria-disabled')).toBeNull();

    vi.advanceTimersByTime(500);
    await pressUndo();
    await press();
    expect(sent(POST)).toHaveLength(1);
    expect(button()).not.toBeNull();
  });

  // f15
  it.each([
    ['sin conexión. Vuelve a intentarlo cuando tengas conexión.', offline],
    ['esta marca es de otro día y ya no se puede quitar.', refusal('MARK_DAY_OVER', 409)],
    ['vas muy rápido. Espera un minuto y vuelve a intentarlo.', refusal('REQUESTS_TOO_FAST', 429)],
    [
      'algo ha fallado por nuestra parte. Vuelve a intentarlo en un rato.',
      refusal('INTERNAL_ERROR', 500),
    ],
  ])('says why it could not, and leaves «Deshacer» with the focus: %s', async (text, failed) => {
    await openCelebrated({ [DELETE]: failed });
    await pressUndo();
    expect(screen.getByRole('alert').textContent).toBe(`Error: ${text}`);
    expect(celebration()).not.toBeNull();
    expect(document.activeElement).toBe(undo());
    // Under the card, it could be behind the tab bar.
    const shown = scrolled.mock.contexts.at(-1) as Element;
    expect(shown.contains(screen.getByRole('alert'))).toBe(true);
  });

  it('says that it is withdrawing only when it takes long', async () => {
    await openCelebrated({ [DELETE]: () => new Promise(() => undefined) });
    vi.useFakeTimers();
    vi.advanceTimersByTime(500);
    fireEvent.click(undo() as HTMLElement);
    act(() => void vi.advanceTimersByTime(399));
    expect(screen.getByRole('status').textContent).toBe('');
    act(() => void vi.advanceTimersByTime(1));
    expect(screen.getByRole('status').textContent).toBe('Info: quitando la marca…');
    expect(undo()?.getAttribute('aria-disabled')).toBe('true');
  });
});

describe('removing the mark of today', () => {
  const pressRemove = async () => {
    const button = remove();
    if (button === null) throw new Error('No «Quitar la marca de hoy»');
    button.focus();
    fireEvent.click(button);
    await act(settle);
  };

  // f5
  it('removes it when the person comes back that day, and offers marking it again', async () => {
    const { sent } = await open({ [GET]: marked, [DELETE]: withdrawn });
    await pressRemove();
    expect(sent(DELETE)).toHaveLength(1);
    expect(markedToday()).toBeNull();
    expect(document.activeElement).toBe(button());
    expect(screen.getByRole('status').textContent).toBe('Info: hemos quitado la marca.');
  });

  it('is offered only when it is marked', async () => {
    await open({ [GET]: unmarked, [POST]: added });
    expect(remove()).toBeNull();
    await press();
    expect(remove()).toBeNull();
  });

  it('says why it could not, and keeps the focus', async () => {
    await open({ [GET]: marked, [DELETE]: refusal('MARK_DAY_OVER', 409) });
    await pressRemove();
    expect(screen.getByRole('alert').textContent).toBe(
      'Error: esta marca es de otro día y ya no se puede quitar.',
    );
    expect(markedToday()).not.toBeNull();
    expect(document.activeElement).toBe(remove());
  });

  it('removes a mark made in another tab, whose day it asks for, and not with a double tap', async () => {
    const { answers, sent } = await open({
      [GET]: unmarked,
      [POST]: refusal('RECIPE_ALREADY_MARKED', 409),
      [DELETE]: withdrawn,
    });
    answers[GET] = marked;
    vi.useFakeTimers({ toFake: ['performance'] });
    await press();
    await pressRemove();
    expect(sent(DELETE)).toHaveLength(0);
    vi.advanceTimersByTime(500);
    await pressRemove();
    expect(sent(DELETE)).toHaveLength(1);
    expect(button()).not.toBeNull();
  });

  it('does not offer it while it does not know of which day it is', async () => {
    const { answers } = await open({
      [GET]: unmarked,
      [POST]: refusal('RECIPE_ALREADY_MARKED', 409),
    });
    answers[GET] = offline;
    await press();
    expect(markedToday()).not.toBeNull();
    expect(remove()).toBeNull();
  });
});
