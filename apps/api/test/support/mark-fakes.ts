import type {
  CookingAccount,
  MarkKey,
  MarkStore,
  MarkTransaction,
} from '../../src/marks/application/ports/mark-store.js';

// A stand-in for the marks, for the tests that run without Docker. It locks nothing: two marks at once
// are proved in integration, on Postgres.

export interface FakeMark extends MarkKey {
  readonly withdrawn: boolean;
}

export const COOK: CookingAccount = {
  timeZone: { timeZone: 'Europe/Madrid', pending: null },
  cooksDaily: false,
};

/**
 * The marks in memory. Any account cooks in Madrid unless `account` says otherwise, and `null` is one
 * that was deleted. It sees the recipes of `visible`, and published `published` of its own.
 */
export function fakeMarkStore({
  account = COOK,
  visible = [],
  published = 0,
  marks = [],
}: {
  account?: CookingAccount | null;
  visible?: readonly string[];
  published?: number;
  marks?: readonly FakeMark[];
} = {}) {
  const rows = [...marks];
  const steps: string[] = [];
  const found = () => Promise.resolve(account ?? undefined);
  const isLive = (row: FakeMark, key: MarkKey) =>
    !row.withdrawn &&
    row.accountId === key.accountId &&
    row.recipeId === key.recipeId &&
    row.day === key.day;

  const transaction: MarkTransaction = {
    lock: () => {
      steps.push('lock');
      return found();
    },
    canSee: (_accountId, recipeId) => Promise.resolve(visible.includes(recipeId)),
    facts: ({ accountId, recipeId, day }, weekStart) => {
      steps.push('facts');
      const own = rows.filter((row) => row.accountId === accountId);
      const live = own.filter((row) => !row.withdrawn);
      const ofRecipe = own.filter((row) => row.recipeId === recipeId && row.day === day);
      return Promise.resolve({
        marksToday: own.filter((row) => row.day === day).length,
        recipeToday: ofRecipe.some((row) => !row.withdrawn)
          ? 'marked'
          : ofRecipe.length > 0
            ? 'withdrawn'
            : 'none',
        cookedBefore: live.some((row) => row.recipeId === recipeId),
        markedThisWeek: own.some((row) => row.day >= weekStart),
        contributions: new Set(live.map((row) => row.recipeId)).size + published,
      });
    },
    add: (key) => {
      steps.push('add');
      rows.push({ ...key, withdrawn: false });
      return Promise.resolve();
    },
    withdraw: (key) => {
      steps.push('withdraw');
      const index = rows.findIndex((row) => isLive(row, key));
      if (index !== -1) rows[index] = { ...key, withdrawn: true };
      return Promise.resolve();
    },
  };
  const store: MarkStore = {
    account: found,
    isMarked: (key) => Promise.resolve(rows.some((row) => isLive(row, key))),
    inTransaction: (work) => work(transaction),
  };
  return { store, rows, steps };
}
