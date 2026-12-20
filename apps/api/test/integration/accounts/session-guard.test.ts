import { randomUUID } from 'node:crypto';

import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import type { Kysely } from 'kysely';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  IDENTITY_PROVIDER,
  type IdentityProvider,
} from '../../../src/accounts/application/ports/identity-provider.js';
import { AppModule } from '../../../src/app.module.js';
import { createDatabase, type Database } from '../../../src/shared/database/database.js';
import { CODES } from '../../../src/shared/errors/codes.js';
import { ProbeController } from '../../support/probe.controller.js';
import { recordingLogger } from '../../support/recording-logger.js';
import { insertAccount } from '../support/accounts.js';
import { startFirebaseAuthEmulator, type FirebaseAuthEmulator } from '../support/firebase-auth.js';
import { createEmptyDatabase, migrateUp, startPostgres } from '../support/postgres.js';
import { NO_PHOTO_STORAGE } from '../../support/photo-fakes.js';

// Only test values, for an emulator that keeps them in memory, with addresses of a domain that is
// reserved for examples (RFC 2606).
const PHRASE = 'fake-phrase-for-the-guard';

interface Person {
  uid: string;
  email: string;
}

// The API as it runs, from `AppModule.forRoot`: its guard and filter, its pool on a real Postgres
// with every migration, and its Firebase app on the Auth emulator of Compose. Only `ProbeController`
// is added, with a route for each kind of access, until T7 brings the first real ones. The tokens
// are real ones, from signing in with the emulator, as the web will.
describe('The global guard, against Postgres and the Auth emulator', () => {
  let postgres: StartedPostgreSqlContainer | undefined;
  let emulator: FirebaseAuthEmulator | undefined;
  let database: Kysely<Database> | undefined;
  let app: NestFastifyApplication | undefined;
  const logs: string[] = [];

  function started() {
    if (emulator === undefined || database === undefined || app === undefined) {
      throw new Error('beforeAll did not finish.');
    }
    return {
      emulator,
      db: database,
      app,
      identity: app.get<IdentityProvider>(IDENTITY_PROVIDER),
    };
  }

  beforeAll(async () => {
    [postgres, emulator] = await Promise.all([startPostgres(), startFirebaseAuthEmulator()]);
    const databaseUrl = await createEmptyDatabase(postgres, 'session_guard');
    await migrateUp(databaseUrl);
    database = createDatabase(databaseUrl);

    // The Admin SDK reads it when the Auth service is created, as `main.ts` lets it in Compose.
    vi.stubEnv('FIREBASE_AUTH_EMULATOR_HOST', emulator.host);
    const moduleRef = await Test.createTestingModule({
      imports: [
        AppModule.forRoot({
          databaseUrl,
          identity: { projectId: emulator.projectId },
          photos: NO_PHOTO_STORAGE,
        }),
      ],
      controllers: [ProbeController],
    }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: recordingLogger(logs),
    });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app?.close();
    vi.unstubAllEnvs();
    await database?.destroy();
    await Promise.all([postgres?.stop(), emulator?.stop()]);
  });

  beforeEach(async () => {
    await started().emulator.clearAccounts();
    await started().db.deleteFrom('accounts').execute();
    logs.length = 0;
  });

  /** A user of Identity Platform, with the uid that the API would have chosen, and no row yet. */
  async function newUser(): Promise<Person> {
    const uid = randomUUID();
    const person = { uid, email: `person-${uid}@example.com` };
    await started().identity.createUser({ ...person, password: PHRASE });
    return person;
  }

  /** A user with the row of its account, as the sign-up leaves them (T7). */
  async function newAccount(alias: string): Promise<Person> {
    const person = await newUser();
    await insertAccount(started().db, { id: person.uid, alias: `${alias}_${randomKey()}` });
    return person;
  }

  /** Keeps aliases apart across tests, because keys are never deleted (ADR-0013). */
  function randomKey(): string {
    return randomUUID().replaceAll('-', '').slice(0, 12);
  }

  async function signIn({ email }: Person): Promise<string> {
    return started().emulator.signIn(email, PHRASE);
  }

  async function get(url: string, token?: string) {
    return started().app.inject({
      method: 'GET',
      url,
      headers: token === undefined ? {} : { authorization: `Bearer ${token}` },
    });
  }

  /** Neither the body of an answer nor the logs carry the token, the email or the uid. */
  function expectNothingOf(person: Person, token: string, body: string): void {
    for (const secret of [token, person.email, person.uid]) {
      expect(body).not.toContain(secret);
      for (const line of logs) expect(line).not.toContain(secret);
    }
  }

  it('answers 401 to a request with no token', async () => {
    const response = await get('/probe/verified');

    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ statusCode: 401, code: CODES.AUTHORIZATION_MISSING });
  });

  it('answers 401 to a token that the emulator did not issue', async () => {
    const response = await get('/probe/verified', 'not-a-token');

    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ statusCode: 401, code: CODES.IDENTITY_TOKEN_INVALID });
  });

  // A sign-up that did not finish, or a user made by hand in the console (ADR-0011).
  it('answers 401 to a real token whose uid has no account here', async () => {
    const person = await newUser();
    const token = await signIn(person);

    const response = await get('/probe/signed-in', token);

    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ statusCode: 401, code: CODES.ACCOUNT_NOT_FOUND });
    expectNothingOf(person, token, response.body);
  });

  describe('with an email that is not verified yet', () => {
    it('answers 403 on a route that asks for a verified email', async () => {
      const person = await newAccount('ana');
      const token = await signIn(person);

      const response = await get('/probe/verified', token);

      expect(response.statusCode).toBe(403);
      expect(response.json()).toEqual({ statusCode: 403, code: CODES.EMAIL_NOT_VERIFIED });
      expectNothingOf(person, token, response.body);
    });

    it('lets the account through on a route marked @AllowUnverifiedEmail()', async () => {
      const person = await newAccount('ana');
      const token = await signIn(person);

      const response = await get('/probe/signed-in', token);

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ id: person.uid, emailVerified: false });
    });
  });

  it('lets a verified account through, and gives the route its own account', async () => {
    const person = await newAccount('ana');
    await started().emulator.verifyEmail(person.email, await signIn(person));
    // The token from before still says `false`, so the web asks for a new one (ADR-0011).
    const token = await signIn(person);

    const response = await get('/probe/verified', token);

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ id: person.uid, emailVerified: true });
    expect(typeof response.json<{ signedInAt: unknown }>().signedInAt).toBe('string');
  });

  // D-FRESHSESSION, through the real Admin SDK: with `checkRevoked`, it also asks the emulator for
  // the user. The emulator always does, so this proves that the route works, not what it asks: the
  // unit test of the adapter and the HTTP tests of the guard see that.
  it('lets a verified account through on a route marked @RequireFreshSession()', async () => {
    const person = await newAccount('ana');
    const unverified = await signIn(person);
    expect((await get('/probe/fresh-session', unverified)).statusCode).toBe(403);
    await started().emulator.verifyEmail(person.email, unverified);

    const response = await get('/probe/fresh-session', await signIn(person));

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ id: person.uid, emailVerified: true });
  });

  // Ana's token is Ana's account, however many accounts there are.
  it('never gives one account the token of another', async () => {
    const ana = await newAccount('ana');
    const bea = await newAccount('bea');

    const asAna = await get('/probe/signed-in', await signIn(ana));
    const asBea = await get('/probe/signed-in', await signIn(bea));

    expect(asAna.json()).toMatchObject({ id: ana.uid });
    expect(asBea.json()).toMatchObject({ id: bea.uid });
  });

  // What holds with Identity Platform as well: the guard asks for the row on every request, so a
  // deleted account is refused at once, while its token is still valid (ADR-0011).
  it('answers 401 as soon as the row of the account is gone, with a token that is still valid', async () => {
    const person = await newAccount('ana');
    const token = await signIn(person);
    expect((await get('/probe/signed-in', token)).statusCode).toBe(200);

    await started().db.deleteFrom('accounts').where('id', '=', person.uid).execute();
    const response = await get('/probe/signed-in', token);

    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ statusCode: 401, code: CODES.ACCOUNT_NOT_FOUND });
  });

  // With the emulator, the Admin SDK asks about the user on every verification, so these are
  // refused here by the token; Identity Platform would refuse a deleted one by its row, as above, and
  // let a revoked or disabled one through for up to an hour (ADR-0011). Either way, a 401.
  describe('when the emulator asks about the user, as it always does', () => {
    it('answers 401 to the token of a deleted user', async () => {
      const person = await newAccount('ana');
      const token = await signIn(person);

      await started().identity.deleteUser(person.uid);
      const response = await get('/probe/signed-in', token);

      expect(response.statusCode).toBe(401);
      expect(response.json()).toEqual({ statusCode: 401, code: CODES.IDENTITY_TOKEN_REVOKED });
      expectNothingOf(person, token, response.body);
    });

    it('answers 401 to the token of a session revoked after it signed in', async () => {
      const person = await newAccount('ana');
      const token = await signIn(person);
      const signedInAt = Date.parse(
        (await get('/probe/signed-in', token)).json<{ signedInAt: string }>().signedInAt,
      );
      // Revoking counts in whole seconds: a sign-in in the same second would still pass (T5).
      await vi.waitFor(
        () => {
          expect(Date.now()).toBeGreaterThanOrEqual(signedInAt + 1000);
        },
        { timeout: 10_000, interval: 100 },
      );

      await started().identity.revokeRefreshTokens(person.uid);
      const response = await get('/probe/signed-in', token);

      expect(response.statusCode).toBe(401);
      expect(response.json()).toEqual({ statusCode: 401, code: CODES.IDENTITY_TOKEN_REVOKED });
    });

    it('answers 401 to the token of a disabled user', async () => {
      const person = await newAccount('ana');
      const token = await signIn(person);

      await started().emulator.disableUser(person.uid);
      const response = await get('/probe/signed-in', token);

      expect(response.statusCode).toBe(401);
      expect(response.json()).toEqual({ statusCode: 401, code: CODES.IDENTITY_TOKEN_REVOKED });
    });
  });
});
