import { vi } from 'vitest';

import type {
  AccountSettings,
  AccountSettingsStore,
  AccountSettingsTransaction,
} from '../../src/accounts/application/ports/account-settings-store.js';

// A stand-in for the port of `/me`, for the tests that run without Docker. The integration tests
// use the real one, against Postgres, where the lock of the row and the keys of the aliases are real.

/** An account as the sign-up leaves it, in Madrid, with its alias changed at `aliasChangedAt`. */
export function settingsOf(alias: string, changes: Partial<AccountSettings> = {}): AccountSettings {
  return {
    alias,
    aliasChangedAt: new Date('2026-11-30T09:00:00Z'),
    timeZone: { timeZone: 'Europe/Madrid', pending: null },
    onboardingAnswer: null,
    ...changes,
  };
}

/**
 * The accounts of `/me`, in memory, by id. A transaction works on a copy, which replaces them when it
 * commits and is thrown away when it rolls back. Each step is written to `steps`, so that a test can
 * read their order.
 */
export function fakeAccountSettingsStore(
  accounts: Record<string, AccountSettings> = {},
  steps: string[] = [],
) {
  let rows = new Map(Object.entries(accounts));

  function transactionOn(draft: Map<string, AccountSettings>): AccountSettingsTransaction {
    return {
      lock: (id) => {
        steps.push('lock');
        return Promise.resolve(draft.get(id));
      },
      update: (id, { timeZone, onboardingAnswer }) => {
        steps.push('update');
        const row = draft.get(id);
        if (row === undefined) return Promise.reject(new Error('The fake has no such row.'));
        draft.set(id, {
          ...row,
          ...(timeZone === undefined ? {} : { timeZone }),
          ...(onboardingAnswer === undefined ? {} : { onboardingAnswer }),
        });
        return Promise.resolve();
      },
    };
  }

  const store = {
    read: vi.fn((id: string): Promise<AccountSettings | undefined> => {
      steps.push('read');
      return Promise.resolve(rows.get(id));
    }),
    async inTransaction<T>(
      work: (transaction: AccountSettingsTransaction) => Promise<T>,
    ): Promise<T> {
      steps.push('begin');
      const draft = new Map(rows);
      let result: T;
      try {
        result = await work(transactionOn(draft));
      } catch (error) {
        steps.push('rollback');
        throw error;
      }
      steps.push('commit');
      rows = draft;
      return result;
    },
  } satisfies AccountSettingsStore;

  return { store, steps, account: (id: string) => rows.get(id) };
}
