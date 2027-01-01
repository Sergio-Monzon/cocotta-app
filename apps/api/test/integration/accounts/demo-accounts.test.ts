import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';

import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { deleteApp, initializeApp, type App } from 'firebase-admin/app';
import { type Auth, getAuth } from 'firebase-admin/auth';
import { sql, type Kysely } from 'kysely';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { runDemoAccountsCommand } from '../../../src/accounts/adapters/cli/demo-accounts-command.js';
import { nodeRandomPasswords } from '../../../src/accounts/adapters/crypto/node-crypto.js';
import { FirebaseDemoUsers } from '../../../src/accounts/adapters/identity/firebase-demo-users.js';
import { KyselyDemoAccountStore } from '../../../src/accounts/adapters/persistence/kysely-demo-account-store.js';
import { readDemoAccountsFile } from '../../../src/accounts/adapters/cli/demo-accounts-file.js';
import { SetUpDemoAccounts } from '../../../src/accounts/application/use-cases/set-up-demo-accounts.js';
import { systemClock } from '../../../src/shared/clock/clock.js';
import { createDatabase, type Database } from '../../../src/shared/database/database.js';
import { recordingOutput } from '../../support/recording-output.js';
import { type FirebaseAuthEmulator, startFirebaseAuthEmulator } from '../support/firebase-auth.js';
import {
  createEmptyDatabase,
  DEMO_SEEDS_FOLDER,
  migrateUp,
  rowCounts,
  startPostgres,
} from '../support/postgres.js';

// The demo accounts as Compose sets them up: the command, on a real Postgres and the emulator, with
// the file of `seeds/demo` (T9). The public demo draws the private passwords instead: that path runs
// below through the use case, on the same emulator.

const README_ID = '7e1fe35c-b4e8-4d1c-b324-4f369157e671';
const UNO_ID = '16a3b154-d07c-4992-9119-75304af80f93';
const DOS_ID = '0056e391-fad9-4065-ab9a-e3860316f9f2';
const README_PASSWORD = 'tomate azul lunes cuchara';
const UNO_LOCAL = 'primera cuenta del emulador local';

/** The claims of a token of the emulator, which signs none. */
function claimsOf(idToken: string): Record<string, unknown> {
  const payload = idToken.split('.')[1] ?? '';
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<string, unknown>;
}

describe('The demo accounts, on a real Postgres and the emulator (T9)', () => {
  let container: StartedPostgreSqlContainer | undefined;
  let emulator: FirebaseAuthEmulator | undefined;
  let app: App | undefined;
  let databases = 0;
  let databaseUrl = '';
  let db: Kysely<Database> | undefined;

  beforeAll(async () => {
    [container, emulator] = await Promise.all([startPostgres(), startFirebaseAuthEmulator()]);
  });

  afterAll(async () => {
    await Promise.all([container?.stop(), emulator?.stop()]);
  });

  beforeEach(async () => {
    if (container === undefined || emulator === undefined) {
      throw new Error('No containers: beforeAll did not finish.');
    }
    await emulator.clearAccounts();
    databases += 1;
    databaseUrl = await createEmptyDatabase(container, `demo_accounts_${String(databases)}`);
    await migrateUp(databaseUrl);
    db = createDatabase(databaseUrl);
    // The Admin SDK reads it when an app creates its Auth service: the command's app, and this one.
    vi.stubEnv('FIREBASE_AUTH_EMULATOR_HOST', emulator.host);
    app = initializeApp(
      { projectId: emulator.projectId },
      `demo-accounts-test-${String(databases)}`,
    );
  });

  afterEach(async () => {
    await db?.destroy();
    if (app) await deleteApp(app);
    vi.unstubAllEnvs();
  });

  function admin(): Auth {
    if (app === undefined) throw new Error('No Firebase app: beforeEach did not finish.');
    return getAuth(app);
  }

  function database(): Kysely<Database> {
    if (db === undefined) throw new Error('No database: beforeEach did not finish.');
    return db;
  }

  function signIn(email: string, password: string): Promise<string> {
    if (emulator === undefined) throw new Error('No emulator: beforeAll did not finish.');
    return emulator.signIn(email, password);
  }

  async function command(...flags: string[]): Promise<string> {
    if (emulator === undefined) throw new Error('No emulator: beforeAll did not finish.');
    const output = recordingOutput();
    const exitCode = await runDemoAccountsCommand(
      [DEMO_SEEDS_FOLDER, ...flags],
      {
        DATABASE_URL: databaseUrl,
        FIREBASE_PROJECT_ID: emulator.projectId,
        FIREBASE_AUTH_EMULATOR_HOST: emulator.host,
      },
      output,
    );
    expect(exitCode, output.text()).toBe(0);
    expect(output.text()).not.toContain(databaseUrl);
    return output.text();
  }

  it('creates the three accounts, verified, in Europe/Madrid, with only the README one protected', async () => {
    await command();

    const rows = await database()
      .selectFrom('accounts')
      .select(['id', 'alias', 'time_zone', 'onboarding_answer', 'deletion_protected'])
      .orderBy('alias')
      .execute();
    expect(rows).toEqual([
      {
        id: README_ID,
        alias: 'demo',
        time_zone: 'Europe/Madrid',
        onboarding_answer: null,
        deletion_protected: true,
      },
      {
        id: DOS_ID,
        alias: 'pruebas_dos',
        time_zone: 'Europe/Madrid',
        onboarding_answer: null,
        deletion_protected: false,
      },
      {
        id: UNO_ID,
        alias: 'pruebas_uno',
        time_zone: 'Europe/Madrid',
        onboarding_answer: null,
        deletion_protected: false,
      },
    ]);
    const readme = claimsOf(await signIn('demo@example.com', README_PASSWORD));
    expect(readme).toMatchObject({ user_id: README_ID, email_verified: true });
    expect(claimsOf(await signIn('pruebas.uno@example.com', UNO_LOCAL))).toMatchObject({
      user_id: UNO_ID,
      email_verified: true,
    });
  });

  it('never prints a password that the file already holds', async () => {
    const text = await command();

    expect(text).not.toContain(README_PASSWORD);
    expect(text).not.toContain(UNO_LOCAL);
    expect(text).toContain('demo <demo@example.com>: created');
  });

  it('leaves the same rows the second time, and the private passwords as they were (D3)', async () => {
    await command();
    const before = await rowCounts(database());
    await admin().updateUser(UNO_ID, { password: 'a password the PO chose by hand' });

    const text = await command();

    expect(await rowCounts(database())).toEqual(before);
    await expect(
      signIn('pruebas.uno@example.com', 'a password the PO chose by hand'),
    ).resolves.toEqual(expect.any(String));
    expect(text).toContain('pruebas_uno <pruebas.uno@example.com>: already there');
  });

  it('restores the README account after a visitor changed it, and ends its sessions (D2)', async () => {
    await command();
    const visitorSession = await signIn('demo@example.com', README_PASSWORD);
    await admin().updateUser(README_ID, {
      email: 'a-visitor@example.org',
      password: 'a password a visitor chose',
      disabled: true,
    });
    await sql`
      update accounts set time_zone = 'America/Lima', onboarding_answer = 'gusto',
        accessibility_preferences = '{"v":1,"theme":"dark","contrast":"more","motion":"reduce","textScale":2}'
      where id = ${README_ID}
    `.execute(database());
    // Identity Platform counts a revocation in whole seconds: a session from the same second lives on.
    await sleep(1100);

    const text = await command();

    expect(claimsOf(await signIn('demo@example.com', README_PASSWORD))).toMatchObject({
      user_id: README_ID,
      email_verified: true,
    });
    await expect(admin().verifyIdToken(visitorSession, true)).rejects.toMatchObject({
      code: 'auth/id-token-revoked',
    });
    expect(
      await database()
        .selectFrom('accounts')
        .select([
          'alias',
          'time_zone',
          'pending_time_zone',
          'onboarding_answer',
          'accessibility_preferences',
          'deletion_protected',
        ])
        .where('id', '=', README_ID)
        .executeTakeFirst(),
    ).toEqual({
      alias: 'demo',
      time_zone: 'Europe/Madrid',
      pending_time_zone: null,
      onboarding_answer: null,
      accessibility_preferences: null,
      deletion_protected: true,
    });
    expect(text).toContain('demo <demo@example.com>: restored');
  });

  it('deletes the marks of the README account, also the withdrawn ones, and nobody else’s (ADR-0021)', async () => {
    await command();
    const recipe = randomUUID();
    const mark = (account: string, withdrawn: Date | null) => ({
      account_id: account,
      recipe_id: recipe,
      day: '2027-01-01',
      created_at: new Date(),
      withdrawn_at: withdrawn,
    });
    await database()
      .insertInto('recipe_marks')
      .values([mark(README_ID, null), mark(README_ID, new Date()), mark(UNO_ID, null)])
      .execute();

    const text = await command();

    expect(await database().selectFrom('recipe_marks').select('account_id').execute()).toEqual([
      { account_id: UNO_ID },
    ]);
    expect(text).toContain('with no marks');
  });

  it('sets the local password back with --reset-password, on the emulator', async () => {
    await command();
    await admin().updateUser(UNO_ID, { password: 'changed while testing by hand' });

    await command('--reset-password', 'pruebas_uno');

    await expect(signIn('pruebas.uno@example.com', UNO_LOCAL)).resolves.toEqual(expect.any(String));
  });

  it('reports and skips a deleted account: its alias is retired, so it cannot come back (ADR-0013)', async () => {
    await command();
    await database().deleteFrom('accounts').where('id', '=', DOS_ID).execute();
    await admin().deleteUser(DOS_ID);

    const text = await command();

    expect(text).toContain('pruebas_dos <pruebas.dos@example.com>: skipped');
    expect(
      await database().selectFrom('accounts').select('id').where('id', '=', DOS_ID).execute(),
    ).toEqual([]);
    await expect(admin().getUser(DOS_ID)).rejects.toMatchObject({ code: 'auth/user-not-found' });
  });

  it('reports the code of a refusal, goes on with the rest, and ends with 1', async () => {
    if (emulator === undefined) throw new Error('No emulator: beforeAll did not finish.');
    // Someone else already has the email of pruebas_uno, as Identity Platform would say.
    await admin().createUser({
      email: 'pruebas.uno@example.com',
      password: 'someone else entirely',
    });
    const output = recordingOutput();

    const exitCode = await runDemoAccountsCommand(
      [DEMO_SEEDS_FOLDER],
      {
        DATABASE_URL: databaseUrl,
        FIREBASE_PROJECT_ID: emulator.projectId,
        FIREBASE_AUTH_EMULATOR_HOST: emulator.host,
      },
      output,
    );

    expect(exitCode).toBe(1);
    expect(output.text()).toContain(
      'pruebas_uno <pruebas.uno@example.com>: failed with IDENTITY_EMAIL_EXISTS.',
    );
    expect(output.text()).toContain('pruebas_dos <pruebas.dos@example.com>: created');
    expect(output.text()).not.toContain('someone else entirely');
  });

  it('keeps the README account from deletion, with the trigger of T3 (D-DELETE)', async () => {
    await command();

    await expect(
      database().deleteFrom('accounts').where('id', '=', README_ID).execute(),
    ).rejects.toThrow('this account is protected from deletion');
  });

  it('outside the emulator, draws each private password once, and it signs in', async () => {
    const file = await readDemoAccountsFile(DEMO_SEEDS_FOLDER);
    if (!file.ok) throw new Error(file.problems.join('\n'));
    const setUp = new SetUpDemoAccounts(
      new KyselyDemoAccountStore(database()),
      new FirebaseDemoUsers(admin()),
      nodeRandomPasswords,
      systemClock,
    );

    const outcomes = await setUp.execute({
      accounts: file.accounts,
      passwords: 'random',
      resetPasswords: new Set(),
    });
    const again = await setUp.execute({
      accounts: file.accounts,
      passwords: 'random',
      resetPasswords: new Set(),
    });

    const uno = outcomes.find(({ alias }) => alias === 'pruebas_uno');
    if (uno?.result !== 'created' || uno.password === undefined) {
      throw new Error('Expected a drawn password for pruebas_uno.');
    }
    expect(uno.password).not.toBe(UNO_LOCAL);
    await expect(signIn('pruebas.uno@example.com', uno.password)).resolves.toEqual(
      expect.any(String),
    );
    await expect(signIn('pruebas.uno@example.com', UNO_LOCAL)).rejects.toThrow(
      'The emulator answered 400',
    );
    expect(again.map(({ result }) => result)).toEqual(['restored', 'kept', 'kept']);
  });
});
