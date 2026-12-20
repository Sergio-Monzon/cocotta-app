import { randomUUID } from 'node:crypto';
import { inspect } from 'node:util';

import { parseAlias } from '@cocotta/domain';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { close, flush } from '@sentry/nestjs';
import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { sql, type Kysely } from 'kysely';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppModule } from '../../../src/app.module.js';
import { createDatabase, type Database } from '../../../src/shared/database/database.js';
import { CODES } from '../../../src/shared/errors/codes.js';
import { startSentry } from '../../../src/shared/observability/start-sentry.js';
import { ProbeController } from '../../support/probe.controller.js';
import { recordingLogger } from '../../support/recording-logger.js';
import { startFakeSentry, type FakeSentry } from '../../shared/observability/fake-sentry.js';
import { startFirebaseAuthEmulator, type FirebaseAuthEmulator } from '../support/firebase-auth.js';
import { startIdentityProxy, type IdentityProxy } from '../support/identity-proxy.js';
import { insertInvitation, invitationOf, newInvitationCode } from '../support/invitations.js';
import { createEmptyDatabase, migrateUp, startPostgres } from '../support/postgres.js';
import { NO_PHOTO_STORAGE } from '../../support/photo-fakes.js';

// The sign-up of ADR-0011 as it runs: `AppModule.forRoot`, its pool on a real Postgres with every
// migration, its Firebase app on the Auth emulator of Compose, and Sentry pointed at a local fake.
// Every request goes over a real socket.
//
// D-SIGNUPPASS: every request of this file sends the same recognisable password, also those that
// fail, and `signUp` checks after each one that it is in no answer, in nothing that the API wrote to
// stdout, stderr, the console or its logger, and in nothing that reached the fake Sentry. Only a test
// value, but one that no other text contains, so that finding it anywhere means a leak.
const RECOGNIZABLE = 'quince-orbit-lagoon-only-for-tests';

const HOUR = 60 * 60 * 1000;

interface Answer {
  status: number;
  body: string;
  json: unknown;
}

/**
 * Runs `call` and keeps everything written meanwhile to stdout, stderr and the console, as the T5
 * test of the adapter does. Vitest takes over the console, so it is watched apart from the streams.
 */
async function capture<T>(call: () => Promise<T>): Promise<{ result: T; output: string[] }> {
  const output: string[] = [];
  const keep = (...parts: unknown[]) => {
    output.push(parts.map((part) => inspect(part, { depth: null })).join(' '));
  };
  const streams = [process.stdout, process.stderr].map((stream) =>
    vi.spyOn(stream, 'write').mockImplementation((chunk: unknown) => {
      keep(chunk);
      return true;
    }),
  );
  const consoles = (['log', 'info', 'warn', 'error', 'debug', 'trace'] as const).map((method) =>
    vi.spyOn(console, method).mockImplementation(keep),
  );
  try {
    return { result: await call(), output };
  } finally {
    for (const spy of [...streams, ...consoles]) spy.mockRestore();
  }
}

describe('The sign-up with an invitation, against Postgres and the Auth emulator', () => {
  let postgres: StartedPostgreSqlContainer | undefined;
  let emulator: FirebaseAuthEmulator | undefined;
  /** Between the API and the emulator, to lose the answers of Identity Platform on purpose. */
  let proxy: IdentityProxy | undefined;
  let proxyClosed = false;
  let database: Kysely<Database> | undefined;
  let sentry: FakeSentry | undefined;
  let app: NestFastifyApplication | undefined;
  let url: string;
  const logs: string[] = [];

  function started() {
    if (
      emulator === undefined ||
      proxy === undefined ||
      database === undefined ||
      app === undefined ||
      !sentry
    ) {
      throw new Error('beforeAll did not finish.');
    }
    return { emulator, proxy, db: database, app, sentry };
  }

  beforeAll(async () => {
    [postgres, emulator, sentry] = await Promise.all([
      startPostgres(),
      startFirebaseAuthEmulator(),
      startFakeSentry(),
    ]);
    expect(
      startSentry({
        SENTRY_DSN: sentry.dsn,
        SENTRY_ENVIRONMENT: 'test',
        SENTRY_RELEASE: 'cocotta-api@test',
        SENTRY_SAMPLE_RATE: '1',
      }),
    ).toBe(true);

    const databaseUrl = await createEmptyDatabase(postgres, 'sign_up');
    await migrateUp(databaseUrl);
    database = createDatabase(databaseUrl);
    // Only in this database, and only for the test of a commit that fails: a check that Postgres
    // runs at COMMIT, for the aliases that start with `commit_fails`, as a lost connection or a
    // deferred constraint would make the commit fail after Identity Platform created the user.
    await sql`
      create function refuse_commit_for_the_test() returns trigger language plpgsql as $$
      begin
        if starts_with(new.alias, 'commit_fails') then
          raise exception 'The test refuses this commit.';
        end if;
        return null;
      end $$
    `.execute(database);
    await sql`
      create constraint trigger refuse_commit_for_the_test after insert on accounts
      deferrable initially deferred for each row execute function refuse_commit_for_the_test()
    `.execute(database);

    // The Admin SDK reads it when the Auth service is created, as `main.ts` lets it in Compose. It
    // reaches the emulator through the proxy, which forwards everything unless a test says not to.
    proxy = await startIdentityProxy(emulator.host);
    vi.stubEnv('FIREBASE_AUTH_EMULATOR_HOST', proxy.host);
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
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
  });

  afterAll(async () => {
    await app?.close();
    vi.unstubAllEnvs();
    await database?.destroy();
    await close();
    await Promise.all([
      postgres?.stop(),
      emulator?.stop(),
      proxyClosed ? undefined : proxy?.close(),
      sentry?.close(),
    ]);
  });

  beforeEach(() => {
    logs.length = 0;
    started().sentry.envelopes.length = 0;
    started().proxy.mode = 'forward';
  });

  let aliases = 0;

  /** An alias that no other test of the file has, because keys are never deleted (ADR-0013). */
  function newAlias(prefix = 'cook'): string {
    aliases += 1;
    return `${prefix}_${String(aliases)}`;
  }

  function newEmail(): string {
    return `person-${randomUUID()}@example.com`;
  }

  /** A valid request for a new invitation, with a new alias and email. */
  async function newRequest(changes: Record<string, string> = {}) {
    const invitationCode = newInvitationCode();
    await insertInvitation(started().db, invitationCode);
    return {
      invitationCode,
      email: newEmail(),
      password: RECOGNIZABLE,
      alias: newAlias(),
      timeZone: 'Europe/Madrid',
      ...changes,
    };
  }

  /**
   * Sends a sign-up and waits for Sentry. Then D-SIGNUPPASS: the password is nowhere that the
   * request reached, whatever the answer was.
   */
  async function signUp(body: unknown): Promise<Answer> {
    const { result, output } = await capture(async () => {
      const response = await fetch(`${url}/accounts`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      });
      const text = await response.text();
      await flush(5000);
      return { status: response.status, text };
    });
    for (const text of [result.text, ...output, ...logs, ...started().sentry.envelopes]) {
      expect(text).not.toContain(RECOGNIZABLE);
    }
    return { status: result.status, body: result.text, json: JSON.parse(result.text) as unknown };
  }

  async function accountWithAlias(alias: string) {
    return started()
      .db.selectFrom('accounts')
      .selectAll()
      .where('alias', '=', alias)
      .executeTakeFirst();
  }

  async function aliasKeyTaken(alias: string): Promise<boolean> {
    const parsed = parseAlias(alias);
    if (!parsed.ok) throw new Error('The alias of the test has to be valid.');
    const row = await started()
      .db.selectFrom('alias_keys')
      .select('key')
      .where('key', '=', parsed.key)
      .executeTakeFirst();
    return row !== undefined;
  }

  /** Whether Identity Platform has a user with this email and the recognisable password. */
  async function canSignIn(email: string): Promise<boolean> {
    return started()
      .emulator.signIn(email, RECOGNIZABLE)
      .then(
        () => true,
        () => false,
      );
  }

  /** What a failed sign-up must leave: no row, no key, no user, and the code as it was. */
  async function expectNothingKept(
    request: { invitationCode: string; email: string; alias: string },
    takenEmailAttempts = 0,
  ): Promise<void> {
    expect(await accountWithAlias(request.alias)).toBeUndefined();
    expect(await aliasKeyTaken(request.alias)).toBe(false);
    expect(await invitationOf(started().db, request.invitationCode)).toMatchObject({
      usedAt: null,
      takenEmailAttempts,
    });
  }

  function sentryCodes(): unknown[] {
    return started()
      .sentry.events()
      .map((event) => (event as { exception?: { values?: { value?: unknown }[] } }).exception)
      .map((exception) => exception?.values?.[0]?.value);
  }

  describe('a sign-up that works', () => {
    it('keeps the account, spends the code, and lets the person in with the guard', async () => {
      const request = await newRequest({ alias: 'Marta_Cocina_1', timeZone: 'europe/madrid' });

      const answer = await signUp(request);

      expect(answer.status).toBe(201);
      expect(answer.json).toEqual({ alias: 'marta_cocina_1', timeZone: 'Europe/Madrid' });

      const account = await accountWithAlias('marta_cocina_1');
      const invitation = await invitationOf(started().db, request.invitationCode);
      expect(account).toMatchObject({ time_zone: 'Europe/Madrid', onboarding_answer: null });
      expect(account?.alias_changed_at).toEqual(invitation.usedAt);
      expect(await aliasKeyTaken('marta_cocina_1')).toBe(true);

      // As the web does next: sign in with the email and the password, and call the API.
      const token = await started().emulator.signIn(request.email, RECOGNIZABLE);
      const signedIn = await fetch(`${url}/probe/signed-in`, {
        headers: { authorization: `Bearer ${token}` },
      });
      expect(signedIn.status).toBe(200);
      expect(await signedIn.json()).toMatchObject({ id: account?.id, emailVerified: false });
      const verified = await fetch(`${url}/probe/verified`, {
        headers: { authorization: `Bearer ${token}` },
      });
      expect(await verified.json()).toEqual({ statusCode: 403, code: CODES.EMAIL_NOT_VERIFIED });
    });
  });

  describe('the rules of the domain and the contract', () => {
    it('answers 400 with the code of the rule, before touching anything', async () => {
      const request = await newRequest({ password: `${RECOGNIZABLE}-cocotta` });

      const answer = await signUp(request);

      expect(answer.json).toEqual({ statusCode: 400, code: CODES.PASSWORD_CONTAINS_CONTEXT });
      await expectNothingKept(request);
    });

    it('answers 400 to a body that is not the contract, repeating none of it', async () => {
      const request = await newRequest();

      const answer = await signUp({ ...request, extra: RECOGNIZABLE });

      expect(answer.json).toEqual({ statusCode: 400, code: CODES.REQUEST_BODY_INVALID });
      await expectNothingKept(request);
    });

    it('answers 400 to a body that is not JSON, repeating none of it', async () => {
      const answer = await signUp(`{"password": "${RECOGNIZABLE}"`);

      expect(answer.status).toBe(400);
    });
  });

  describe('an invitation that does not sign anyone up', () => {
    const past = (hours: number) => new Date(Date.now() - hours * HOUR);

    it.each([
      ['used', { usedAt: past(0.5) }, 410, CODES.INVITATION_USED],
      ['spent', { takenEmailAttempts: 3 }, 410, CODES.INVITATION_SPENT],
      ['expired', { createdAt: past(48), expiresAt: past(1) }, 410, CODES.INVITATION_EXPIRED],
      // D-INVITECODE: used before expired, so one answer is enough.
      [
        'used and then expired',
        { createdAt: past(48), usedAt: past(24), expiresAt: past(1) },
        410,
        CODES.INVITATION_USED,
      ],
      [
        'spent and then expired',
        { createdAt: past(48), takenEmailAttempts: 3, expiresAt: past(1) },
        410,
        CODES.INVITATION_SPENT,
      ],
    ])('answers %s, and keeps nothing', async (_name, changes, status, code) => {
      const invitationCode = newInvitationCode();
      await insertInvitation(started().db, invitationCode, changes);
      const request = {
        invitationCode,
        email: newEmail(),
        password: RECOGNIZABLE,
        alias: newAlias(),
        timeZone: 'Europe/Madrid',
      };

      const answer = await signUp(request);

      expect(answer.json).toEqual({ statusCode: status, code });
      expect(await accountWithAlias(request.alias)).toBeUndefined();
      expect(await aliasKeyTaken(request.alias)).toBe(false);
      expect(await canSignIn(request.email)).toBe(false);
    });

    it('answers 400 to a code that no invitation has, and to one without its form', async () => {
      const unknown = { ...(await newRequest()), invitationCode: newInvitationCode() };
      const malformed = { ...(await newRequest()), invitationCode: 'TEST-0000' };

      expect((await signUp(unknown)).json).toEqual({
        statusCode: 400,
        code: CODES.INVITATION_CODE_INVALID,
      });
      expect((await signUp(malformed)).json).toEqual({
        statusCode: 400,
        code: CODES.INVITATION_CODE_INVALID,
      });
    });
  });

  describe('an alias whose key is taken (ADR-0013)', () => {
    it.each([
      ['the same alias', (alias: string) => alias],
      ['an alias in capitals', (alias: string) => alias.toUpperCase()],
      // «rn» reads as «m», so both have the same key.
      ['a confusable alias', (alias: string) => alias.replace('m', 'rn')],
    ])('answers 409 to %s, rolls back and leaves the code unspent', async (_name, variant) => {
      const first = await newRequest({ alias: newAlias('mar') });
      expect((await signUp(first)).status).toBe(201);
      const second = await newRequest({ alias: variant(first.alias) });

      const answer = await signUp(second);

      expect(answer.json).toEqual({ statusCode: 409, code: CODES.ALIAS_UNAVAILABLE });
      expect(await invitationOf(started().db, second.invitationCode)).toMatchObject({
        usedAt: null,
      });
      expect(await canSignIn(second.email)).toBe(false);
    });

    it('answers 409 to the key of a retired alias, which no account uses', async () => {
      const retired = newAlias('retired');
      const parsed = parseAlias(retired);
      if (!parsed.ok) throw new Error('The alias of the test has to be valid.');
      await started().db.insertInto('alias_keys').values({ key: parsed.key }).execute();

      const answer = await signUp(await newRequest({ alias: retired }));

      expect(answer.json).toEqual({ statusCode: 409, code: CODES.ALIAS_UNAVAILABLE });
    });
  });

  describe('an email that already has an account (D-EMAILEXISTS, D-CODEATTEMPTS)', () => {
    it('answers 409 three times, counts outside the rolled-back transaction, and the third spends the code', async () => {
      const taken = await newRequest();
      expect((await signUp(taken)).status).toBe(201);
      const request = await newRequest({ email: taken.email });

      const answers = [];
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        const answer = await signUp({ ...request, alias: newAlias() });
        answers.push(answer.json);
        const invitation = await invitationOf(started().db, request.invitationCode);
        expect(invitation).toMatchObject({ usedAt: null, takenEmailAttempts: attempt });
      }

      expect(answers).toEqual([
        { statusCode: 409, code: CODES.IDENTITY_EMAIL_EXISTS },
        { statusCode: 409, code: CODES.IDENTITY_EMAIL_EXISTS },
        { statusCode: 409, code: CODES.IDENTITY_EMAIL_EXISTS_INVITATION_SPENT },
      ]);
      // Spent: a fourth does not get as far as Identity Platform, also with a new email.
      expect((await signUp({ ...request, email: newEmail(), alias: newAlias() })).json).toEqual({
        statusCode: 410,
        code: CODES.INVITATION_SPENT,
      });
      expect(started().sentry.events()).toEqual([]);
    });

    it('rolls back the account and the key, and does not spend the code', async () => {
      const taken = await newRequest();
      expect((await signUp(taken)).status).toBe(201);
      const request = await newRequest({ email: taken.email });

      expect((await signUp(request)).status).toBe(409);
      await expectNothingKept(request, 1);
    });
  });

  describe('Identity Platform refuses for another reason', () => {
    // As Identity Platform answers when its email provider is turned off: `OPERATION_NOT_ALLOWED`,
    // which the adapter does not translate (`IDENTITY_PROVIDER_FAILED`).
    it('answers 500, reports its code, and keeps nothing', async () => {
      const request = await newRequest();
      started().proxy.mode = 'refuse-creation';

      const answer = await signUp(request);

      expect(answer.status).toBe(500);
      expect(sentryCodes()).toEqual([CODES.IDENTITY_PROVIDER_FAILED]);
      expect(logs.join('\n')).toContain(CODES.IDENTITY_PROVIDER_FAILED);
      await expectNothingKept(request);
      expect(await canSignIn(request.email)).toBe(false);
    });
  });

  describe('a commit that fails after the user was created (ADR-0011, step 4)', () => {
    it('deletes the user again, answers 500, reports it, and keeps nothing', async () => {
      const request = await newRequest({ alias: newAlias('commit_fails') });

      const answer = await signUp(request);

      expect(answer.status).toBe(500);
      expect(sentryCodes()).toEqual([CODES.SIGNUP_NOT_COMMITTED]);
      expect(await canSignIn(request.email)).toBe(false);
      await expectNothingKept(request);
    });
  });

  describe('two sign-ups at once', () => {
    it('with the same code: exactly one signs up, and the other finds the code used', async () => {
      const first = await newRequest();
      const second = { ...first, email: newEmail(), alias: newAlias() };

      const answers = await Promise.all([signUp(first), signUp(second)]);

      expect(answers.map(({ status }) => status).sort()).toEqual([201, 410]);
      expect(answers.find(({ status }) => status === 410)?.json).toEqual({
        statusCode: 410,
        code: CODES.INVITATION_USED,
      });
      const signedUp = await Promise.all([canSignIn(first.email), canSignIn(second.email)]);
      expect(signedUp.filter(Boolean)).toHaveLength(1);
    });

    it('with the same alias: exactly one keeps it, and the other finds it taken', async () => {
      const first = await newRequest();
      const second = await newRequest({ alias: first.alias });

      const answers = await Promise.all([signUp(first), signUp(second)]);

      expect(answers.map(({ status }) => status).sort()).toEqual([201, 409]);
      expect(answers.find(({ status }) => status === 409)?.json).toEqual({
        statusCode: 409,
        code: CODES.ALIAS_UNAVAILABLE,
      });
      const unspent = await Promise.all(
        [first, second].map(async ({ invitationCode }) =>
          invitationOf(started().db, invitationCode),
        ),
      );
      expect(unspent.filter(({ usedAt }) => usedAt === null)).toHaveLength(1);
    });

    // ADR-0011, «Consecuencias»: the third attempt, also with two at once. The count never passes
    // 3, and each answer says that the code is spent.
    it('with an email that has an account, on the last attempt: the count stops at 3', async () => {
      const taken = await newRequest();
      expect((await signUp(taken)).status).toBe(201);
      const invitationCode = newInvitationCode();
      await insertInvitation(started().db, invitationCode, { takenEmailAttempts: 2 });
      const attempt = () => ({
        invitationCode,
        email: taken.email,
        password: RECOGNIZABLE,
        alias: newAlias(),
        timeZone: 'Europe/Madrid',
      });

      const answers = await Promise.all([signUp(attempt()), signUp(attempt())]);

      const codes = answers.map(({ json }) => (json as { code: string }).code);
      expect(codes).toContain(CODES.IDENTITY_EMAIL_EXISTS_INVITATION_SPENT);
      for (const code of codes) {
        expect([CODES.IDENTITY_EMAIL_EXISTS_INVITATION_SPENT, CODES.INVITATION_SPENT]).toContain(
          code,
        );
      }
      expect(await invitationOf(started().db, invitationCode)).toMatchObject({
        usedAt: null,
        takenEmailAttempts: 3,
      });
    });
  });

  // D-SIGNUPORPHAN: Identity Platform creates the user, and its answer never arrives. The SDK
  // repeats the request on the reset connection, 4 times, and ends with a network error.
  describe('Identity Platform that creates the user and does not answer (D-SIGNUPORPHAN)', () => {
    it('deletes that user after the rollback, answers 503 and keeps nothing', async () => {
      const request = await newRequest();
      started().proxy.mode = 'lose-creation-answers';

      const answer = await signUp(request);

      expect(answer.json).toEqual({ statusCode: 503, code: CODES.IDENTITY_PROVIDER_UNAVAILABLE });
      expect(sentryCodes()).toEqual([CODES.IDENTITY_PROVIDER_UNAVAILABLE]);
      expect(await canSignIn(request.email)).toBe(false);
      await expectNothingKept(request);
    });

    it('answers 500 and reports it when that user cannot be deleted either', async () => {
      const request = await newRequest();
      started().proxy.mode = 'lose-creation-answers-refuse-deletion';

      const answer = await signUp(request);

      expect(answer.status).toBe(500);
      expect(sentryCodes()).toEqual([CODES.SIGNUP_USER_ORPHANED]);
      // The orphan: a user with no account here, which the guard refuses (ADR-0011).
      expect(await canSignIn(request.email)).toBe(true);
      await expectNothingKept(request);
    });

    // Only the first answer is lost: the resend of the SDK reaches the emulator, which answers that
    // the uid already has a user, the one the first request created. Not next to the first test of
    // this group, whose event is the same: Sentry's Dedupe integration would drop this one.
    it('deletes that user when the resend finds its uid taken, and answers 503', async () => {
      const request = await newRequest();
      started().proxy.mode = 'lose-first-creation-answer';

      const answer = await signUp(request);

      expect(answer.json).toEqual({ statusCode: 503, code: CODES.IDENTITY_PROVIDER_UNAVAILABLE });
      expect(sentryCodes()).toEqual([CODES.IDENTITY_PROVIDER_UNAVAILABLE]);
      expect(await canSignIn(request.email)).toBe(false);
      await expectNothingKept(request);
    });
  });

  // Last, because it closes the proxy for good: from then on, nothing answers the API. The PO keeps
  // this 500 (D-SIGNUPORPHAN): the API cannot know whether the user was created.
  describe('Identity Platform out of reach', () => {
    it('cannot delete the user either, so answers 500 and reports it, and keeps nothing', async () => {
      const request = await newRequest();
      await started().proxy.close();
      proxyClosed = true;

      const answer = await signUp(request);

      expect(answer.status).toBe(500);
      expect(logs.join('\n')).toContain(CODES.SIGNUP_USER_ORPHANED);
      expect(sentryCodes()).toEqual([CODES.SIGNUP_USER_ORPHANED]);
      expect(await canSignIn(request.email)).toBe(false);
      await expectNothingKept(request);
    });
  });
});
