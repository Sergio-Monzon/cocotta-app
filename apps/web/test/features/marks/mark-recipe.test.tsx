import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MarkRecipe } from '../../../src/features/marks/mark-recipe';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import { settle } from '../../shared/session/fake-identity';
import { api, json, offline, refusal, type Answer } from '../collections/collections-page';

// Marking a recipe as cooked from its page (S6 and S8 of M5; f2, f5 and f7 of its sketches).

const GET = 'GET /recipes/pollo/marks';
const POST = 'POST /recipes/pollo/marks';
const TODAY = '2027-01-01';
const unmarked = json({ day: null });
const marked = json({ day: TODAY });
const added = json({ day: TODAY, level: null }, 201);

async function open(answers: Record<string, Answer>) {
  const { client, ...rest } = api(answers);
  render(
    <AppIntlProvider>
      <MarkRecipe recipeId="pollo" client={client} reportError={rest.reportError} />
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
afterEach(() => {
  vi.unstubAllGlobals();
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
});

describe('marking', () => {
  it('marks it, and takes the focus to what it says', async () => {
    const { sent } = await open({ [GET]: unmarked, [POST]: added });
    await press();
    expect(sent(POST)).toHaveLength(1);
    expect(button()).toBeNull();
    expect(document.activeElement).toBe(markedToday());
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
    expect(screen.getByRole('alert').textContent).toBe('');
  });

  it.each([
    ['sin conexión. Vuelve a intentarlo cuando tengas conexión.', offline],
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
    expect(markedToday()).not.toBeNull();
    expect(screen.getByRole('alert').textContent).toBe('');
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
