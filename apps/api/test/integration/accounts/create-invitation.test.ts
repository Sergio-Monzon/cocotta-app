import { parseInvitationCode } from '@cocotta/domain';
import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import type { Kysely } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { runCreateInvitationCommand } from '../../../src/accounts/adapters/cli/create-invitation-command.js';
import { sha256InvitationCodeHash } from '../../../src/accounts/adapters/crypto/node-crypto.js';
import { KyselySignUpStore } from '../../../src/accounts/adapters/persistence/kysely-sign-up-store.js';
import { createDatabase, type Database } from '../../../src/shared/database/database.js';
import { recordingOutput } from '../../support/recording-output.js';
import { createEmptyDatabase, migrateUp, startPostgres } from '../support/postgres.js';

const NOW = new Date('2026-12-02T10:00:00.000Z');
const HOUR = 60 * 60 * 1000;
const PRINTED_CODE = /\b[0-9A-HJKMNP-TV-Z]{4}(?:-[0-9A-HJKMNP-TV-Z]{4}){5}\b/g;

describe('The command that creates an invitation, on a real Postgres (T9)', () => {
  let container: StartedPostgreSqlContainer | undefined;
  let databaseUrl = '';
  let db: Kysely<Database> | undefined;

  beforeAll(async () => {
    container = await startPostgres();
    databaseUrl = await createEmptyDatabase(container, 'invitations_script');
    await migrateUp(databaseUrl);
    db = createDatabase(databaseUrl);
  });

  afterAll(async () => {
    await db?.destroy();
    await container?.stop();
  });

  function database(): Kysely<Database> {
    if (db === undefined) throw new Error('No database: beforeAll did not finish.');
    return db;
  }

  async function createOne(): Promise<string> {
    const output = recordingOutput();
    const exitCode = await runCreateInvitationCommand({ DATABASE_URL: databaseUrl }, output, {
      now: () => NOW,
    });
    expect(exitCode).toBe(0);
    const codes = output.text().match(PRINTED_CODE) ?? [];
    expect(codes).toHaveLength(1);
    expect(output.text()).not.toContain(databaseUrl);
    return codes[0] ?? '';
  }

  it('prints the code once, and the table keeps only its hash and its instants', async () => {
    const code = await createOne();
    const parsed = parseInvitationCode(code);
    if (!parsed.ok) throw new Error('The command printed a code without its form.');

    const rows = await database().selectFrom('invitations').selectAll().execute();
    const row = rows.find((candidate) =>
      candidate.code_hash.equals(Buffer.from(sha256InvitationCodeHash.of(parsed.code))),
    );
    expect({ ...row, code_hash: undefined }).toEqual({
      code_hash: undefined,
      created_at: NOW,
      expires_at: new Date(NOW.getTime() + 336 * HOUR),
      used_at: null,
      taken_email_attempts: 0,
    });
    expect(JSON.stringify(rows)).not.toContain(parsed.code);
  });

  it('draws a new code each time', async () => {
    const first = await createOne();
    const second = await createOne();

    expect(second).not.toBe(first);
  });

  it('writes a code that the sign-up can spend, as written or in lowercase', async () => {
    const code = await createOne();
    const parsed = parseInvitationCode(code.toLowerCase());
    if (!parsed.ok) throw new Error('The command printed a code without its form.');
    const store = new KyselySignUpStore(database());

    const spent = await store.inTransaction((transaction) =>
      transaction.spendInvitation(
        sha256InvitationCodeHash.of(parsed.code),
        new Date(NOW.getTime() + HOUR),
      ),
    );

    expect(spent).toBe(true);
  });

  it('says that nothing was created when the database does not answer', async () => {
    const output = recordingOutput();

    const exitCode = await runCreateInvitationCommand(
      { DATABASE_URL: 'postgres://cocotta:a-password-to-hide@127.0.0.1:1/cocotta' },
      output,
      { now: () => NOW },
    );

    expect(exitCode).toBe(1);
    expect(output.text()).toContain('No invitation was created');
    expect(output.text()).not.toMatch(PRINTED_CODE);
    expect(output.text()).not.toContain('a-password-to-hide');
  });
});
