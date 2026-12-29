import type { AccountTimeZone } from '@cocotta/domain';
import { describe, expect, it } from 'vitest';

import { MarkRecipe } from '../../../src/marks/application/use-cases/mark-recipe.js';
import { ReadTodaysMark } from '../../../src/marks/application/use-cases/read-todays-mark.js';
import { WithdrawMark } from '../../../src/marks/application/use-cases/withdraw-mark.js';
import { COOK, fakeMarkStore, type FakeMark } from '../../support/mark-fakes.js';
import { fixedClock } from '../../support/sign-up-fakes.js';

const ANA = { id: 'ana', emailVerified: true, signedInAt: new Date('2027-01-13T08:00:00Z') };
const SOUP = 'soup';
/** A Wednesday, at noon in Madrid. */
const NOON = new Date('2027-01-13T11:00:00Z');
const TODAY = '2027-01-13';

const markOf = (recipeId: string, day: string, withdrawn = false): FakeMark => ({
  accountId: ANA.id,
  recipeId,
  day,
  withdrawn,
});

describe('MarkRecipe', () => {
  const mark = (tables: ReturnType<typeof fakeMarkStore>, now = NOON) =>
    new MarkRecipe(tables.store, fixedClock(now)).execute(ANA, SOUP);

  it('saves the mark on the day of the account, and says how to celebrate it', async () => {
    const tables = fakeMarkStore({ visible: [SOUP] });

    expect(await mark(tables)).toEqual({ day: TODAY, celebration: 'complete', level: null });

    expect(tables.rows).toEqual([markOf(SOUP, TODAY)]);
    expect(tables.steps).toEqual(['lock', 'facts', 'add']);
  });

  it.each<[string, string, AccountTimeZone, string]>([
    [
      'already tomorrow in Madrid',
      '2027-01-13T23:30:00Z',
      { timeZone: 'Europe/Madrid', pending: null },
      '2027-01-14',
    ],
    [
      'still yesterday in New York',
      '2027-01-13T03:00:00Z',
      { timeZone: 'America/New_York', pending: null },
      '2027-01-12',
    ],
    [
      'the zone that has just come into force',
      '2027-01-13T23:30:00Z',
      {
        timeZone: 'Europe/Madrid',
        pending: { timeZone: 'Atlantic/Canary', startsOn: '2027-01-14' },
      },
      '2027-01-13',
    ],
  ])('takes the day from the zone of the account: %s', async (_name, now, timeZone, day) => {
    const tables = fakeMarkStore({ visible: [SOUP], account: { ...COOK, timeZone } });

    expect(await mark(tables, new Date(now))).toMatchObject({ day });
  });

  it('starts the week on Monday', async () => {
    const after = (day: string) =>
      mark(
        fakeMarkStore({
          visible: [SOUP],
          marks: [markOf('stew', day)],
          account: { ...COOK, cooksDaily: true },
        }),
      );

    expect(await after('2027-01-11')).toMatchObject({ celebration: 'brief' });
    expect(await after('2027-01-10')).toMatchObject({ celebration: 'complete' });
  });

  it('says the level that the mark reaches', async () => {
    const tables = fakeMarkStore({ visible: [SOUP], published: 4 });

    expect(await mark(tables)).toMatchObject({ celebration: 'complete', level: 1 });
  });

  it.each([
    ['a recipe that the account cannot see', fakeMarkStore(), 'RECIPE_NOT_FOUND'],
    [
      'a second mark of the day',
      fakeMarkStore({ visible: [SOUP], marks: [markOf(SOUP, TODAY)] }),
      'RECIPE_ALREADY_MARKED',
    ],
    [
      'the sixteenth of the day, also after withdrawing one',
      fakeMarkStore({
        visible: [SOUP],
        marks: Array.from({ length: 15 }, (_, n) => markOf(`r${String(n)}`, TODAY, n === 0)),
      }),
      'MARKS_DAILY_FULL',
    ],
    ['an account that was just deleted', fakeMarkStore({ account: null }), 'ACCOUNT_NOT_FOUND'],
  ])('refuses %s, and saves nothing', async (_name, tables, code) => {
    await expect(mark(tables)).rejects.toMatchObject({ code });

    expect(tables.steps).not.toContain('add');
  });
});

describe('WithdrawMark', () => {
  const withdraw = (tables: ReturnType<typeof fakeMarkStore>, day: string, now: string) =>
    new WithdrawMark(tables.store, fixedClock(new Date(now))).execute(ANA, SOUP, day);

  it.each([
    ['the same day', '2027-01-13T22:59:00Z'],
    ['half an hour after midnight', '2027-01-13T23:29:59Z'],
  ])('withdraws it %s, and keeps its row', async (_name, now) => {
    const tables = fakeMarkStore({ marks: [markOf(SOUP, TODAY)] });

    await withdraw(tables, TODAY, now);

    expect(tables.rows).toEqual([markOf(SOUP, TODAY, true)]);
    expect(tables.steps).toEqual(['lock', 'withdraw']);
  });

  it('works again when there is nothing left to withdraw', async () => {
    const tables = fakeMarkStore({ marks: [markOf(SOUP, TODAY, true)] });

    await expect(withdraw(tables, TODAY, NOON.toISOString())).resolves.toBeUndefined();
  });

  it('refuses one of a day that is over', async () => {
    const tables = fakeMarkStore({ marks: [markOf(SOUP, TODAY)] });

    await expect(withdraw(tables, TODAY, '2027-01-13T23:30:00Z')).rejects.toMatchObject({
      code: 'MARK_DAY_OVER',
    });
    expect(tables.rows).toEqual([markOf(SOUP, TODAY)]);
  });

  it('refuses an account that was just deleted', async () => {
    await expect(
      withdraw(fakeMarkStore({ account: null }), TODAY, NOON.toISOString()),
    ).rejects.toMatchObject({ code: 'ACCOUNT_NOT_FOUND' });
  });
});

describe('ReadTodaysMark', () => {
  const read = (tables: ReturnType<typeof fakeMarkStore>) =>
    new ReadTodaysMark(tables.store, fixedClock(NOON)).execute(ANA, SOUP);

  it.each([
    ['the one of today', markOf(SOUP, TODAY), TODAY],
    ['nothing from yesterday', markOf(SOUP, '2027-01-12'), null],
    ['nothing once it was withdrawn', markOf(SOUP, TODAY, true), null],
    ['nothing of another recipe', markOf('stew', TODAY), null],
  ])('finds %s', async (_name, mark, day) => {
    expect(await read(fakeMarkStore({ marks: [mark] }))).toEqual({ day });
  });

  it('refuses an account that was just deleted', async () => {
    await expect(read(fakeMarkStore({ account: null }))).rejects.toMatchObject({
      code: 'ACCOUNT_NOT_FOUND',
    });
  });
});
