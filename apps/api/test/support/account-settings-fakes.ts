import { parseAlias } from '@cocotta/domain';
import { vi } from 'vitest';

import type { AccountPhotos } from '../../src/accounts/application/ports/account-photos.js';
import type {
  AccountSettings,
  AccountSettingsStore,
  AccountSettingsTransaction,
} from '../../src/accounts/application/ports/account-settings-store.js';

// A stand-in for the port of `/me`, for the tests that run without Docker. The integration tests
// use the real one, against Postgres, where the lock of the row and the keys of the aliases are real.

/**
 * An account as the sign-up leaves it, in Madrid, with its alias changed at `aliasChangedAt`, and
 * no choices of ACC-1 yet (D-ACCSYNC).
 */
export function settingsOf(alias: string, changes: Partial<AccountSettings> = {}): AccountSettings {
  return {
    alias,
    aliasChangedAt: new Date('2026-11-30T09:00:00Z'),
    timeZone: { timeZone: 'Europe/Madrid', pending: null },
    onboardingAnswer: null,
    accessibility: null,
    avatar: { kind: 'initial' },
    protected: false,
    ...changes,
  };
}

/** The key of an alias, as the domain computes it (ADR-0013). */
export function keyOf(alias: string): string {
  const parsed = parseAlias(alias);
  if (!parsed.ok) throw new Error('A test alias has to follow the rules of the domain.');
  return parsed.key;
}

interface Tables {
  rows: Map<string, AccountSettings>;
  aliasKeys: Set<string>;
}

/**
 * The accounts of `/me`, in memory, by id, with the table of alias keys: those of their aliases, and
 * any `retired` ones. A transaction works on a copy, which replaces them when it commits and is
 * thrown away when it rolls back. Each step is written to `steps`, so that a test can read their
 * order.
 */
export function fakeAccountSettingsStore(
  accounts: Record<string, AccountSettings> = {},
  steps: string[] = [],
  { retired = [] }: { retired?: string[] } = {},
) {
  let tables: Tables = {
    rows: new Map(Object.entries(accounts)),
    aliasKeys: new Set([...Object.values(accounts).map(({ alias }) => keyOf(alias)), ...retired]),
  };

  function transactionOn(draft: Tables): AccountSettingsTransaction {
    return {
      lock: (id) => {
        steps.push('lock');
        return Promise.resolve(draft.rows.get(id));
      },
      reserveAliasKey: (key) => {
        steps.push('reserve');
        if (draft.aliasKeys.has(key)) return Promise.resolve(false);
        draft.aliasKeys.add(key);
        return Promise.resolve(true);
      },
      update: (id, { alias, timeZone, onboardingAnswer, accessibility, avatar }) => {
        steps.push('update');
        const row = draft.rows.get(id);
        if (row === undefined) return Promise.reject(new Error('The fake has no such row.'));
        draft.rows.set(id, {
          ...row,
          ...(alias === undefined ? {} : { alias: alias.alias, aliasChangedAt: alias.at }),
          ...(timeZone === undefined ? {} : { timeZone }),
          ...(onboardingAnswer === undefined ? {} : { onboardingAnswer }),
          ...(accessibility === undefined ? {} : { accessibility }),
          ...(avatar === undefined ? {} : { avatar }),
        });
        return Promise.resolve();
      },
      delete: (id) => {
        steps.push('delete');
        // The key of its alias stays in the table, retired, as in Postgres (ADR-0013 § 6).
        if (!draft.rows.delete(id)) return Promise.reject(new Error('The fake has no such row.'));
        return Promise.resolve();
      },
    };
  }

  const store = {
    read: vi.fn((id: string): Promise<AccountSettings | undefined> => {
      steps.push('read');
      return Promise.resolve(tables.rows.get(id));
    }),
    async inTransaction<T>(
      work: (transaction: AccountSettingsTransaction) => Promise<T>,
    ): Promise<T> {
      steps.push('begin');
      const draft = { rows: new Map(tables.rows), aliasKeys: new Set(tables.aliasKeys) };
      let result: T;
      try {
        result = await work(transactionOn(draft));
      } catch (error) {
        steps.push('rollback');
        throw error;
      }
      steps.push('commit');
      tables = draft;
      return result;
    },
  } satisfies AccountSettingsStore;

  return {
    store,
    steps,
    account: (id: string) => tables.rows.get(id),
    aliasKeys: () => [...tables.aliasKeys],
  };
}

/** The photos of the people, with a storage that always answers. Each cleaning writes its step. */
export function fakeAccountPhotos(steps: string[] = []) {
  const step = (name: string) =>
    vi.fn((): Promise<void> => {
      steps.push(name);
      return Promise.resolve();
    });
  return {
    receive: (_accountId, _upload, keep) => keep('a-key'),
    linkTo: (photoKey) => Promise.resolve(`https://storage.example/${photoKey}?signed`),
    deleteReplaced: step('replaced file'),
    deleteLeftFiles: step('files'),
  } satisfies AccountPhotos;
}
