import { createHash } from 'node:crypto';

import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { sql, type Insertable, type Kysely } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { Database, InvitationsTable } from '../../../src/shared/database/database.js';
import { createMigratedDatabase, startPostgres } from '../support/postgres.js';

// SQLSTATE codes that Postgres gives each kind of refusal.
const UNIQUE = '23505';
const CHECK = '23514';
const NOT_NULL = '23502';

const HOUR = 60 * 60 * 1000;
const CREATED = new Date('2026-11-25T10:00:00Z');
// D-INVITECODE: a code works for 14 days.
const FOURTEEN_DAYS_LATER = new Date(CREATED.getTime() + 14 * 24 * HOUR);

describe('invitations, on a real Postgres', () => {
  let container: StartedPostgreSqlContainer | undefined;
  let database: Kysely<Database> | undefined;
  let created = 0;

  function db(): Kysely<Database> {
    if (database === undefined) throw new Error('No database: beforeAll did not finish.');
    return database;
  }

  /** The SHA-256 of a code that no other test uses, as the script of T9 will store it. */
  function newHash(): Buffer {
    created += 1;
    return createHash('sha256')
      .update(`code-${String(created)}`)
      .digest();
  }

  async function createInvitation(
    values: Partial<Insertable<InvitationsTable>> = {},
  ): Promise<Buffer> {
    const code_hash = values.code_hash ?? newHash();
    await db()
      .insertInto('invitations')
      .values({ code_hash, created_at: CREATED, expires_at: FOURTEEN_DAYS_LATER, ...values })
      .execute();
    return code_hash;
  }

  async function updateInvitation(
    code_hash: Buffer,
    values: Partial<Insertable<InvitationsTable>>,
  ): Promise<void> {
    await db().updateTable('invitations').set(values).where('code_hash', '=', code_hash).execute();
  }

  beforeAll(async () => {
    container = await startPostgres();
    database = await createMigratedDatabase(container, 'invitations');
  });

  afterAll(async () => {
    await database?.destroy();
    await container?.stop();
  });

  it('keeps a new code unused, with no failed attempt', async () => {
    const code_hash = await createInvitation();

    const invitation = await db()
      .selectFrom('invitations')
      .selectAll()
      .where('code_hash', '=', code_hash)
      .executeTakeFirstOrThrow();

    expect(invitation).toEqual({
      code_hash,
      created_at: CREATED,
      expires_at: FOURTEEN_DAYS_LATER,
      used_at: null,
      taken_email_attempts: 0,
    });
  });

  it.each(['code_hash', 'created_at', 'expires_at'])(
    'refuses an invitation without %s',
    async (column) => {
      const values = {
        code_hash: newHash(),
        created_at: CREATED,
        expires_at: FOURTEEN_DAYS_LATER,
        [column]: null,
      };

      await expect(
        sql`
          insert into invitations (code_hash, created_at, expires_at)
          values (${values.code_hash}, ${values.created_at}, ${values.expires_at})
        `.execute(db()),
      ).rejects.toMatchObject({ code: NOT_NULL, column });
    },
  );

  describe('the hash of the code (P-50)', () => {
    it('refuses a code that is already there', async () => {
      const code_hash = await createInvitation();

      await expect(createInvitation({ code_hash })).rejects.toMatchObject({
        code: UNIQUE,
        constraint: 'invitations_pkey',
      });
    });

    // The plain code never reaches the database: only the 32 bytes of its SHA-256 fit.
    it.each([
      ['the code itself', Buffer.from('COCOTTA-INVITE-2026')],
      ['31 bytes', Buffer.alloc(31, 1)],
      ['33 bytes', Buffer.alloc(33, 1)],
      ['nothing', Buffer.alloc(0)],
    ])('refuses %s, which is not a SHA-256', async (_name, code_hash) => {
      await expect(createInvitation({ code_hash })).rejects.toMatchObject({
        code: CHECK,
        constraint: 'invitations_code_hash_sha256',
      });
    });
  });

  describe('the expiry (D-INVITECODE)', () => {
    it('takes a code that works for less than 14 days', async () => {
      await expect(
        createInvitation({ expires_at: new Date(CREATED.getTime() + HOUR) }),
      ).resolves.toBeInstanceOf(Buffer);
    });

    it.each([
      ['when it is created', CREATED],
      ['before it is created', new Date(CREATED.getTime() - HOUR)],
      ['a second after the 14 days', new Date(FOURTEEN_DAYS_LATER.getTime() + 1000)],
    ])('refuses a code that expires %s', async (_name, expires_at) => {
      await expect(createInvitation({ expires_at })).rejects.toMatchObject({
        code: CHECK,
        constraint: 'invitations_expiry',
      });
    });
  });

  describe('the single use (D-INVITECODE)', () => {
    it('takes a use between its creation and its expiry', async () => {
      const code_hash = await createInvitation();

      await updateInvitation(code_hash, { used_at: new Date(CREATED.getTime() + HOUR) });

      const { used_at } = await db()
        .selectFrom('invitations')
        .select('used_at')
        .where('code_hash', '=', code_hash)
        .executeTakeFirstOrThrow();
      expect(used_at).toEqual(new Date(CREATED.getTime() + HOUR));
    });

    it.each([
      ['before it was created', new Date(CREATED.getTime() - 1000)],
      ['when it expires', FOURTEEN_DAYS_LATER],
      ['after it expired', new Date(FOURTEEN_DAYS_LATER.getTime() + HOUR)],
    ])('refuses a use %s', async (_name, used_at) => {
      const code_hash = await createInvitation();

      await expect(updateInvitation(code_hash, { used_at })).rejects.toMatchObject({
        code: CHECK,
        constraint: 'invitations_used_in_time',
      });
    });
  });

  describe('the sign-ups with an email that already has an account (D-CODEATTEMPTS)', () => {
    it('counts up to 3', async () => {
      const code_hash = await createInvitation();

      await updateInvitation(code_hash, { taken_email_attempts: 3 });

      const { taken_email_attempts } = await db()
        .selectFrom('invitations')
        .select('taken_email_attempts')
        .where('code_hash', '=', code_hash)
        .executeTakeFirstOrThrow();
      expect(taken_email_attempts).toBe(3);
    });

    it.each([-1, 4])('refuses a count of %i', async (taken_email_attempts) => {
      const code_hash = await createInvitation();

      await expect(updateInvitation(code_hash, { taken_email_attempts })).rejects.toMatchObject({
        code: CHECK,
        constraint: 'invitations_taken_email_attempts_range',
      });
    });

    it('refuses a fourth, also when two sign-ups add one at the same time', async () => {
      const code_hash = await createInvitation({ taken_email_attempts: 2 });
      const addOne = () =>
        sql`
          update invitations set taken_email_attempts = taken_email_attempts + 1
          where code_hash = ${code_hash}
        `.execute(db());

      const results = await Promise.allSettled([addOne(), addOne()]);

      expect(results.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
      expect(results.find(({ status }) => status === 'rejected')).toMatchObject({
        reason: { code: CHECK, constraint: 'invitations_taken_email_attempts_range' },
      });
    });

    it('refuses to use a code that three such sign-ups spent', async () => {
      const code_hash = await createInvitation({ taken_email_attempts: 3 });

      await expect(
        updateInvitation(code_hash, { used_at: new Date(CREATED.getTime() + HOUR) }),
      ).rejects.toMatchObject({ code: CHECK, constraint: 'invitations_spent_not_used' });
    });

    it('takes a use after one or two of them, because the code is not spent yet', async () => {
      const code_hash = await createInvitation({ taken_email_attempts: 2 });

      await expect(
        updateInvitation(code_hash, { used_at: new Date(CREATED.getTime() + HOUR) }),
      ).resolves.toBeUndefined();
    });
  });
});
