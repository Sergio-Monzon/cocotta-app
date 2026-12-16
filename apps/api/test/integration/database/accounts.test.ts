import { randomUUID } from 'node:crypto';

import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { sql, type Insertable, type Kysely } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type {
  AccessibilityPreferences,
  AccountsTable,
  Database,
} from '../../../src/shared/database/database.js';
import { createMigratedDatabase, startPostgres } from '../support/postgres.js';

// SQLSTATE codes that Postgres gives each kind of refusal.
const UNIQUE = '23505';
const FOREIGN_KEY = '23503';
const CHECK = '23514';
const NOT_NULL = '23502';
const RESTRICT = '23001';

const SIGN_UP = new Date('2026-11-25T10:00:00Z');
const PREFERENCES: AccessibilityPreferences = {
  v: 1,
  theme: 'dark',
  contrast: 'system',
  motion: 'reduce',
  textScale: 1.25,
};

// One migrated database for the whole file. Each test writes rows with names of its own, so no test
// sees another's.
describe('accounts and alias_keys, on a real Postgres', () => {
  let container: StartedPostgreSqlContainer | undefined;
  let database: Kysely<Database> | undefined;
  let created = 0;

  function db(): Kysely<Database> {
    if (database === undefined) throw new Error('No database: beforeAll did not finish.');
    return database;
  }

  /** A key that no other test uses. Any text will do: the domain computes the real ones (T4). */
  async function newKey(): Promise<string> {
    created += 1;
    const key = `key-${String(created)}`;
    await db().insertInto('alias_keys').values({ key }).execute();
    return key;
  }

  /** An account with its own key, alias and uid, as the sign-up will write it (ADR-0011). */
  async function createAccount(values: Partial<Insertable<AccountsTable>> = {}): Promise<string> {
    const alias_key = values.alias_key ?? (await newKey());
    created += 1;
    const id = values.id ?? `uid-${String(created)}`;
    await db()
      .insertInto('accounts')
      .values({
        id,
        alias: `cook${String(created)}`,
        alias_key,
        alias_changed_at: SIGN_UP,
        time_zone: 'Europe/Madrid',
        ...values,
      })
      .execute();
    return id;
  }

  async function keyExists(key: string): Promise<boolean> {
    const row = await db()
      .selectFrom('alias_keys')
      .select('key')
      .where('key', '=', key)
      .executeTakeFirst();
    return row !== undefined;
  }

  beforeAll(async () => {
    container = await startPostgres();
    database = await createMigratedDatabase(container, 'accounts');
  });

  afterAll(async () => {
    await database?.destroy();
    await container?.stop();
  });

  describe('alias_keys: every key ever used, which is never freed (ADR-0013)', () => {
    it('refuses a key that is already there, active or retired', async () => {
      const key = await newKey();

      await expect(db().insertInto('alias_keys').values({ key }).execute()).rejects.toMatchObject({
        code: UNIQUE,
        constraint: 'alias_keys_pkey',
      });
    });

    it('refuses an empty key', async () => {
      await expect(
        db().insertInto('alias_keys').values({ key: '' }).execute(),
      ).rejects.toMatchObject({ code: CHECK, constraint: 'alias_keys_key_not_empty' });
    });

    it('keeps the key when its account is deleted, so nobody can take the alias again', async () => {
      const key = await newKey();
      const id = await createAccount({ alias_key: key });

      await db().deleteFrom('accounts').where('id', '=', id).execute();

      expect(await keyExists(key)).toBe(true);
    });

    it('keeps the previous key when the account changes its alias (D-ALIASCHANGE)', async () => {
      const previous = await newKey();
      const id = await createAccount({ alias_key: previous });
      const next = await newKey();

      await db()
        .updateTable('accounts')
        .set({ alias: `renamed${String(created)}`, alias_key: next })
        .where('id', '=', id)
        .execute();

      expect(await keyExists(previous)).toBe(true);
    });

    it('refuses to delete a retired key, which no account uses', async () => {
      const key = await newKey();

      await expect(
        db().deleteFrom('alias_keys').where('key', '=', key).execute(),
      ).rejects.toMatchObject({ code: RESTRICT });
      expect(await keyExists(key)).toBe(true);
    });

    it('refuses to delete the key of an account', async () => {
      const key = await newKey();
      await createAccount({ alias_key: key });

      await expect(
        db().deleteFrom('alias_keys').where('key', '=', key).execute(),
      ).rejects.toMatchObject({ code: RESTRICT });
    });

    it('refuses to change a key, which would free the old one', async () => {
      const key = await newKey();

      await expect(
        db()
          .updateTable('alias_keys')
          .set({ key: `${key}-changed` })
          .where('key', '=', key)
          .execute(),
      ).rejects.toMatchObject({ code: RESTRICT });
      expect(await keyExists(key)).toBe(true);
    });
  });

  describe('accounts', () => {
    it('keeps what the sign-up writes, and fills in the rest', async () => {
      const key = await newKey();

      const id = await createAccount({ id: 'a-uid', alias: 'peña.cocina', alias_key: key });

      const account = await db()
        .selectFrom('accounts')
        .selectAll()
        .where('id', '=', id)
        .executeTakeFirstOrThrow();
      expect(account).toMatchObject({
        id: 'a-uid',
        alias: 'peña.cocina',
        alias_key: key,
        alias_changed_at: SIGN_UP,
        time_zone: 'Europe/Madrid',
        pending_time_zone: null,
        pending_time_zone_starts_on: null,
        onboarding_answer: null,
        accessibility_preferences: null,
        deletion_protected: false,
      });
      expect(account.created_at).toBeInstanceOf(Date);
      expect(account.updated_at).toEqual(account.created_at);
    });

    it.each(['id', 'alias', 'alias_key', 'alias_changed_at', 'time_zone'])(
      'refuses an account without %s',
      async (column) => {
        const key = await newKey();
        const values = {
          id: `uid-null-${column}`,
          alias: `nulls${String(created)}`,
          alias_key: key,
          alias_changed_at: SIGN_UP,
          time_zone: 'Europe/Madrid',
          [column]: null,
        };

        await expect(
          sql`
            insert into accounts (id, alias, alias_key, alias_changed_at, time_zone)
            values (${values.id}, ${values.alias}, ${values.alias_key}, ${values.alias_changed_at},
              ${values.time_zone})
          `.execute(db()),
        ).rejects.toMatchObject({ code: NOT_NULL, column });
      },
    );

    describe('the uid (ADR-0011)', () => {
      it.each([
        ['one character', 'u'],
        ['a UUID, as the API may generate', randomUUID()],
        ['128 characters, the most that Identity Platform takes', 'u'.repeat(128)],
      ])('takes %s', async (_name, id) => {
        expect(await createAccount({ id })).toBe(id);
      });

      it.each([
        ['an empty uid', ''],
        ['129 characters', 'u'.repeat(129)],
      ])('refuses %s', async (_name, id) => {
        await expect(createAccount({ id })).rejects.toMatchObject({
          code: CHECK,
          constraint: 'accounts_id_length',
        });
      });

      it('refuses a uid that another account has', async () => {
        const id = await createAccount();

        await expect(createAccount({ id })).rejects.toMatchObject({
          code: UNIQUE,
          constraint: 'accounts_pkey',
        });
      });
    });

    describe('the alias and its key (ADR-0013)', () => {
      it('refuses a second account with the same key, as two confusable aliases have', async () => {
        const key = await newKey();
        await createAccount({ alias: 'marta', alias_key: key });

        await expect(createAccount({ alias: 'rnarta', alias_key: key })).rejects.toMatchObject({
          code: UNIQUE,
          constraint: 'accounts_alias_key_unique',
        });
      });

      it('refuses a key that is not in alias_keys', async () => {
        await expect(createAccount({ alias_key: 'never-inserted' })).rejects.toMatchObject({
          code: FOREIGN_KEY,
          constraint: 'accounts_alias_key_fkey',
        });
      });

      // The key of the same alias can change with a new version of Unicode, and then two accounts
      // could show the same alias with different keys.
      it('refuses a second account with the same alias, even with another key', async () => {
        await createAccount({ alias: 'twin' });

        await expect(createAccount({ alias: 'twin' })).rejects.toMatchObject({
          code: UNIQUE,
          constraint: 'accounts_alias_unique',
        });
      });

      it.each([
        ['3 characters', 'ana'],
        ['24 characters', 'a'.repeat(24)],
        ['ñ, written as one character (NFC)', 'peña'],
        ['digits, «_» and dots between letters', 'marta_cocina.2'],
      ])('takes an alias with %s', async (_name, alias) => {
        await expect(createAccount({ alias })).resolves.toBeTypeOf('string');
      });

      // The domain says which rule failed (T4). These only stop a form that no rule allows.
      it.each([
        ['2 characters', 'an'],
        ['25 characters', 'a'.repeat(25)],
        ['a capital letter', 'Marta'],
        ['a dot at the start', '.marta'],
        ['a dot at the end', 'marta.'],
        ['two dots in a row', 'mar..ta'],
        ['a space', 'mar ta'],
        ['its «@»', '@marta'],
        ['an accent', 'martá'],
        ['ñ as «n» and a combining tilde (NFD)', 'peña'],
        ['a full-width letter', 'ｍarta'],
      ])('refuses an alias with %s', async (_name, alias) => {
        await expect(createAccount({ alias })).rejects.toMatchObject({
          code: CHECK,
          constraint: 'accounts_alias_form',
        });
      });
    });

    describe('the time zone (D-TZ)', () => {
      it('refuses an empty zone', async () => {
        await expect(createAccount({ time_zone: '' })).rejects.toMatchObject({
          code: CHECK,
          constraint: 'accounts_time_zone_not_empty',
        });
      });

      it('keeps a pending zone with the local day it starts on, as text', async () => {
        const id = await createAccount({
          pending_time_zone: 'America/Mexico_City',
          pending_time_zone_starts_on: '2026-11-26',
        });

        const account = await db()
          .selectFrom('accounts')
          .select(['pending_time_zone', 'pending_time_zone_starts_on'])
          .where('id', '=', id)
          .executeTakeFirstOrThrow();

        // A day, not an instant: as a `Date`, it would be midnight in the zone of the server.
        expect(account).toEqual({
          pending_time_zone: 'America/Mexico_City',
          pending_time_zone_starts_on: '2026-11-26',
        });
      });

      it.each([
        ['a pending zone without its day', { pending_time_zone: 'Europe/Lisbon' }],
        ['a day without its pending zone', { pending_time_zone_starts_on: '2026-11-26' }],
      ])('refuses %s', async (_name, values) => {
        await expect(createAccount(values)).rejects.toMatchObject({
          code: CHECK,
          constraint: 'accounts_pending_time_zone_complete',
        });
      });

      it('refuses a pending zone that is the current one', async () => {
        await expect(
          createAccount({
            time_zone: 'Europe/Madrid',
            pending_time_zone: 'Europe/Madrid',
            pending_time_zone_starts_on: '2026-11-26',
          }),
        ).rejects.toMatchObject({ code: CHECK, constraint: 'accounts_pending_time_zone_differs' });
      });
    });

    describe('the answer of the onboarding (D-ONBOARDING, G2 § 4)', () => {
      it.each(['gusto', 'diario'] as const)('takes «%s»', async (answer) => {
        await expect(createAccount({ onboarding_answer: answer })).resolves.toBeTypeOf('string');
      });

      it.each(['Gusto', 'otro', ''])('refuses «%s»', async (answer) => {
        await expect(
          sql`
            insert into accounts (id, alias, alias_key, alias_changed_at, time_zone, onboarding_answer)
            values (${`uid-answer-${answer}`}, ${`answer${String(created)}`}, ${await newKey()},
              ${SIGN_UP}, 'Europe/Madrid', ${answer})
          `.execute(db()),
        ).rejects.toMatchObject({ code: CHECK, constraint: 'accounts_onboarding_answer_known' });
      });
    });

    describe('the preferences of ACC-1, in the shape v1 of ADR-0010', () => {
      it('gives back the same object it was given', async () => {
        const id = await createAccount({ accessibility_preferences: PREFERENCES });

        const { accessibility_preferences } = await db()
          .selectFrom('accounts')
          .select('accessibility_preferences')
          .where('id', '=', id)
          .executeTakeFirstOrThrow();

        expect(accessibility_preferences).toEqual(PREFERENCES);
      });

      it.each([1, 1.25, 1.5, 1.75, 2] as const)('takes a text scale of %s', async (textScale) => {
        await expect(
          createAccount({ accessibility_preferences: { ...PREFERENCES, textScale } }),
        ).resolves.toBeTypeOf('string');
      });

      it.each([
        ['another version', { ...PREFERENCES, v: 2 }],
        ['a missing choice', { v: 1, theme: 'dark', contrast: 'system', motion: 'reduce' }],
        ['a field that v1 does not have', { ...PREFERENCES, language: 'es' }],
        ['a theme that is not a choice', { ...PREFERENCES, theme: 'sepia' }],
        ['a contrast that is not a choice', { ...PREFERENCES, contrast: 'less' }],
        ['a motion that is not a choice', { ...PREFERENCES, motion: 'none' }],
        ['a text scale between the steps', { ...PREFERENCES, textScale: 1.1 }],
        ['a text scale written as text', { ...PREFERENCES, textScale: '1.25' }],
        ['a choice set to null', { ...PREFERENCES, theme: null }],
        ['a list instead of an object', ['v', 'theme', 'contrast', 'motion', 'textScale']],
        ['a bare number', 1],
      ])('refuses %s', async (_name, preferences) => {
        const id = await createAccount();

        await expect(
          sql`
            update accounts set accessibility_preferences = ${JSON.stringify(preferences)}::jsonb
            where id = ${id}
          `.execute(db()),
        ).rejects.toMatchObject({
          code: CHECK,
          constraint: 'accounts_accessibility_preferences_v1',
        });
      });
    });

    describe('the README account (D-DELETE)', () => {
      it('can be deleted when it is not protected, which is the default', async () => {
        const id = await createAccount();

        await db().deleteFrom('accounts').where('id', '=', id).execute();

        const left = await db()
          .selectFrom('accounts')
          .select('id')
          .where('id', '=', id)
          .executeTakeFirst();
        expect(left).toBeUndefined();
      });

      it('refuses to delete a protected account, whatever the query', async () => {
        const id = await createAccount({ deletion_protected: true });

        await expect(
          db().deleteFrom('accounts').where('id', '=', id).execute(),
        ).rejects.toMatchObject({ code: RESTRICT });
        const left = await db()
          .selectFrom('accounts')
          .select('id')
          .where('id', '=', id)
          .executeTakeFirst();
        expect(left).toEqual({ id });
      });
    });

    it('moves updated_at on every change, and leaves created_at as it was', async () => {
      const before = new Date('2026-01-01T00:00:00Z');
      const id = await createAccount({ created_at: before, updated_at: before });

      await db()
        .updateTable('accounts')
        .set({ onboarding_answer: 'diario' })
        .where('id', '=', id)
        .execute();

      const account = await db()
        .selectFrom('accounts')
        .select(['created_at', 'updated_at'])
        .where('id', '=', id)
        .executeTakeFirstOrThrow();
      expect(account.created_at).toEqual(before);
      expect(account.updated_at.getTime()).toBeGreaterThan(before.getTime());
    });
  });
});
