import { apiErrorSchema, signUpResponseSchema } from '@cocotta/contracts';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { IdentityProvider } from '../../../../src/accounts/application/ports/identity-provider.js';
import { CODES } from '../../../../src/shared/errors/codes.js';
import { recordingLogger } from '../../../support/recording-logger.js';
import {
  fakeSignUpIdentity,
  fakeSignUpStore,
  type FakeInvitation,
} from '../../../support/sign-up-fakes.js';
import { testingAppModule } from '../../../support/testing-app.js';

// `POST /accounts`, through the real Fastify adapter, with `inject`, and the real guard, filter,
// controller and use case of `AppModule`. Identity Platform and the tables are stand-ins: the
// integration tests use the real ones, against the Auth emulator and Postgres.

const HOUR = 60 * 60 * 1000;
const CODE = 'TEST00000000000000000001';

// Recognisable values, so that finding them in an answer or a log is a leak.
const PHRASE = 'fig-lantern-meadow-http-test';
const EMAIL = 'persona-http-test@example.com';
const REQUEST = {
  invitationCode: 'test-0000-0000-0000-0000-0001',
  email: EMAIL,
  password: PHRASE,
  alias: 'Marta_Cocina',
  timeZone: 'europe/madrid',
};
const SECRETS = [PHRASE, EMAIL, REQUEST.invitationCode, CODE];

function invitation(changes: Partial<FakeInvitation> = {}): FakeInvitation {
  const now = Date.now();
  return {
    createdAt: new Date(now - HOUR),
    expiresAt: new Date(now + HOUR),
    usedAt: null,
    takenEmailAttempts: 0,
    ...changes,
  };
}

describe('POST /accounts, the sign-up with an invitation', () => {
  let app: NestFastifyApplication | undefined;
  const logs: string[] = [];
  const steps: string[] = [];

  beforeEach(() => {
    logs.length = 0;
    steps.length = 0;
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  async function start({
    invitations = { [CODE]: invitation() },
    createUser,
    deleteUser,
    identity = fakeSignUpIdentity(steps, {
      ...(createUser === undefined ? {} : { createUser }),
      ...(deleteUser === undefined ? {} : { deleteUser }),
    }),
  }: {
    invitations?: Record<string, FakeInvitation>;
    createUser?: string;
    deleteUser?: string;
    identity?: IdentityProvider;
  } = {}) {
    const tables = fakeSignUpStore(steps, { invitations });
    const moduleRef = await testingAppModule({ identity, signUpStore: tables.store }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: recordingLogger(logs),
    });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    // Only what the requests write: NestJS logs its routes while it starts.
    logs.length = 0;
    return { app, tables };
  }

  async function post(payload: unknown, headers: Record<string, string> = {}) {
    const started = app ?? (await start()).app;
    return started.inject({
      method: 'POST',
      url: '/accounts',
      headers: { 'content-type': 'application/json', ...headers },
      ...(typeof payload === 'string' ? { payload } : { payload: JSON.stringify(payload) }),
    });
  }

  /** The answer has none of the values of the request, and nothing was logged. */
  function expectNothingRepeated(body: string): void {
    for (const secret of SECRETS) {
      expect(body).not.toContain(secret);
      for (const line of logs) expect(line).not.toContain(secret);
    }
  }

  it('answers 201 with the alias and the zone as they were stored, and needs no session', async () => {
    await start();

    const response = await post(REQUEST);

    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({ alias: 'marta_cocina', timeZone: 'Europe/Madrid' });
    expect(signUpResponseSchema.safeParse(response.json()).success).toBe(true);
    expect(steps).toEqual(['begin', 'spend', 'reserve', 'insert', 'createUser', 'commit']);
    expectNothingRepeated(response.body);
    expect(logs).toEqual([]);
  });

  // The contract: five texts, and nothing else. Zod's own messages would name the fields and the
  // rules, so the answer is the code alone, as for any other error (D-ERRORBODY).
  it.each([
    ['no body', undefined],
    ['a list', [REQUEST]],
    ['a text', JSON.stringify(PHRASE)],
    ['null', 'null'],
    ['a field that is missing', { ...REQUEST, timeZone: undefined }],
    ['a field that is not a text', { ...REQUEST, alias: 42 }],
    ['a field that the contract does not have', { ...REQUEST, isAdmin: true }],
    ['the password as a number', { ...REQUEST, password: 123456789012345 }],
  ])('answers 400 REQUEST_BODY_INVALID to %s, repeating none of it', async (_name, payload) => {
    await start();

    const response =
      payload === undefined
        ? await app?.inject({ method: 'POST', url: '/accounts' })
        : await post(payload);

    expect(response?.statusCode).toBe(400);
    expect(response?.json()).toEqual({ statusCode: 400, code: CODES.REQUEST_BODY_INVALID });
    expectNothingRepeated(response?.body ?? '');
    expect(logs).toEqual([]);
    expect(steps).toEqual([]);
  });

  // Fastify reads the JSON before NestJS sees it, and refuses a body that is not JSON with a fixed
  // text of its own, which never repeats the body: `secure-json-parse` throws, and Fastify replaces
  // that error with `FST_ERR_CTP_INVALID_JSON_BODY` (fastify 5.12.8).
  it('answers 400 to a body that is not JSON, without repeating it or logging it', async () => {
    await start();

    const response = await post(`{"password": "${PHRASE}", "email": "${EMAIL}"`);

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      statusCode: 400,
      message: "Body is not valid JSON but content-type is set to 'application/json'",
    });
    expectNothingRepeated(response.body);
    expect(logs).toEqual([]);
  });

  it.each([
    ['a code without its form', { invitationCode: 'not-a-code' }, CODES.INVITATION_CODE_INVALID],
    ['a password of 14 characters', { password: 'fourteen-chars' }, CODES.PASSWORD_TOO_SHORT],
    [
      'a password with the email',
      { password: `${PHRASE}-persona-http-test` },
      CODES.PASSWORD_CONTAINS_CONTEXT,
    ],
    ['a reserved alias', { alias: 'soporte' }, CODES.ALIAS_RESERVED],
    ['an unknown zone', { timeZone: 'Mars/Olympus_Mons' }, CODES.TIME_ZONE_INVALID],
  ])('answers 400 to %s, with the code of its rule', async (_name, changes, code) => {
    await start();

    const response = await post({ ...REQUEST, ...changes });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ statusCode: 400, code });
    expectNothingRepeated(response.body);
    expect(logs).toEqual([]);
  });

  it.each([
    ['used', { usedAt: new Date(Date.now() - HOUR) }, CODES.INVITATION_USED],
    ['spent', { takenEmailAttempts: 3 }, CODES.INVITATION_SPENT],
    ['expired', { expiresAt: new Date(Date.now() - 1) }, CODES.INVITATION_EXPIRED],
  ])('answers 410 to an invitation that was %s', async (_name, changes, code) => {
    await start({ invitations: { [CODE]: invitation(changes) } });

    const response = await post(REQUEST);

    expect(response.statusCode).toBe(410);
    expect(response.json()).toEqual({ statusCode: 410, code });
    expect(logs).toEqual([]);
  });

  it('answers 400 to a code that no invitation has', async () => {
    await start({ invitations: {} });

    const response = await post(REQUEST);

    expect(response.json()).toEqual({ statusCode: 400, code: CODES.INVITATION_CODE_INVALID });
  });

  it('answers 409 to an alias whose key is taken', async () => {
    const other = 'TEST00000000000000000002';
    await start({ invitations: { [CODE]: invitation(), [other]: invitation() } });
    expect((await post({ ...REQUEST, invitationCode: other })).statusCode).toBe(201);

    const response = await post({ ...REQUEST, alias: 'rnarta_cocina' });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ statusCode: 409, code: CODES.ALIAS_UNAVAILABLE });
  });

  it('answers 409 to an email that already has an account, and both codes at the third', async () => {
    await start({ createUser: CODES.IDENTITY_EMAIL_EXISTS });

    const answers = [];
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const response = await post(REQUEST);
      answers.push(response.json());
      expectNothingRepeated(response.body);
    }

    expect(answers).toEqual([
      { statusCode: 409, code: CODES.IDENTITY_EMAIL_EXISTS },
      { statusCode: 409, code: CODES.IDENTITY_EMAIL_EXISTS },
      { statusCode: 409, code: CODES.IDENTITY_EMAIL_EXISTS_INVITATION_SPENT },
    ]);
    expect(logs).toEqual([]);
  });

  it('answers 503 when Identity Platform does not answer, and logs only its code', async () => {
    await start({ createUser: CODES.IDENTITY_PROVIDER_UNAVAILABLE });

    const response = await post(REQUEST);

    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({
      statusCode: 503,
      code: CODES.IDENTITY_PROVIDER_UNAVAILABLE,
    });
    expect(logs.join('\n')).toContain(CODES.IDENTITY_PROVIDER_UNAVAILABLE);
    expectNothingRepeated(response.body);
    // D-SIGNUPORPHAN: the user it may have created is deleted, after the rollback.
    expect(steps.slice(-2)).toEqual(['rollback', 'deleteUser']);
  });

  // D-SIGNUPORPHAN: the SDK resent a request whose first answer was lost, and the resend found the
  // uid taken by the user that the first one created.
  it('answers 503 to a uid already taken, after deleting that user', async () => {
    await start({ createUser: CODES.IDENTITY_UID_EXISTS });

    const response = await post(REQUEST);

    expect(response.json()).toEqual({
      statusCode: 503,
      code: CODES.IDENTITY_PROVIDER_UNAVAILABLE,
    });
    expect(steps.slice(-2)).toEqual(['rollback', 'deleteUser']);
    expectNothingRepeated(response.body);
  });

  it('answers 500, outside the contract, when that user cannot be deleted either', async () => {
    await start({
      createUser: CODES.IDENTITY_PROVIDER_UNAVAILABLE,
      deleteUser: CODES.IDENTITY_PROVIDER_UNAVAILABLE,
    });

    const response = await post(REQUEST);

    expect(response.statusCode).toBe(500);
    expect(apiErrorSchema.safeParse(response.json()).success).toBe(false);
    expect(logs.join('\n')).toContain(CODES.SIGNUP_USER_ORPHANED);
    expectNothingRepeated(response.body);
  });

  // ADR-0011, the PO on 1/12/2026: a slow Identity Platform cannot take every connection of the pool.
  it('answers 503 SIGNUP_BUSY at once to a third sign-up while two wait for Identity Platform', async () => {
    const [second, third] = ['TEST00000000000000000002', 'TEST00000000000000000003'] as const;
    const identity = fakeSignUpIdentity(steps);
    const answers: (() => void)[] = [];
    identity.createUser.mockImplementation(
      ({ uid }) =>
        new Promise<string>((resolve) => {
          answers.push(() => {
            resolve(uid);
          });
        }),
    );
    await start({ identity, invitations: { [CODE]: invitation(), [second]: invitation() } });
    // Each one with its own email and alias, as two real sign-ups at once would need: the same alias
    // would collide on its key in Postgres, even if the fake store cannot see the other transaction.
    const other = { email: 'otra-persona-http-test@example.com', alias: 'Lucia_Cocina' };
    const running = [post(REQUEST), post({ ...REQUEST, ...other, invitationCode: second })];
    await vi.waitFor(() => {
      expect(answers).toHaveLength(2);
    });

    const response = await post({ ...REQUEST, invitationCode: third });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({ statusCode: 503, code: CODES.SIGNUP_BUSY });
    expect(logs.join('\n')).toContain(CODES.SIGNUP_BUSY);
    expectNothingRepeated(response.body);
    for (const answer of answers) answer();
    expect((await Promise.all(running)).map(({ statusCode }) => statusCode)).toEqual([201, 201]);
  });

  it('answers 500, outside the contract, to anything else that Identity Platform refuses', async () => {
    await start({ createUser: CODES.IDENTITY_PROVIDER_FAILED });

    const response = await post(REQUEST);

    expect(response.statusCode).toBe(500);
    expect(apiErrorSchema.safeParse(response.json()).success).toBe(false);
    expect(logs.join('\n')).toContain(CODES.IDENTITY_PROVIDER_FAILED);
    expectNothingRepeated(response.body);
  });
});
