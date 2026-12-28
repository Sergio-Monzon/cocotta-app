import { randomUUID } from 'node:crypto';

import { meResponseSchema } from '@cocotta/contracts';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import type { Kysely } from 'kysely';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ACCOUNT_SETTINGS_STORE,
  type AccountSettingsStore,
} from '../../../src/accounts/application/ports/account-settings-store.js';
import {
  IDENTITY_PROVIDER,
  type IdentityProvider,
} from '../../../src/accounts/application/ports/identity-provider.js';
import { AppModule } from '../../../src/app.module.js';
import { CLOCK, type Clock } from '../../../src/shared/clock/clock.js';
import { createDatabase, type Database } from '../../../src/shared/database/database.js';
import { CodedError } from '../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../src/shared/errors/codes.js';
import { keyOf } from '../../support/account-settings-fakes.js';
import { recordingLogger } from '../../support/recording-logger.js';
import { startFirebaseAuthEmulator, type FirebaseAuthEmulator } from '../support/firebase-auth.js';
import { insertInvitation, newInvitationCode } from '../support/invitations.js';
import { createEmptyDatabase, migrateUp, startPostgres } from '../support/postgres.js';
import { NO_PHOTO_STORAGE } from '../../support/photo-fakes.js';

// `/me` as it runs: `AppModule.forRoot`, its pool on a real Postgres with every migration, and its
// Firebase app on the Auth emulator of Compose. Each account is created as a person creates it, with
// `POST /accounts` and an invitation, and signs in with the emulator, as the web will. Only the clock
// of the API is the test's, so that it can stand on either side of a local midnight.

// Only test values, for an emulator that keeps them in memory, with addresses of a domain that is
// reserved for examples (RFC 2606).
const PHRASE = 'fake-phrase-for-the-me-tests';
const HOUR = 60 * 60 * 1000;

// The four choices of ACC-1, as the settings sheet saves them all at once (D-ACCSYNC).
const DARK_AND_LARGE = {
  theme: 'dark',
  contrast: 'more',
  motion: 'reduce',
  textScale: 1.75,
} as const;
const LIGHT = { theme: 'light', contrast: 'system', motion: 'full', textScale: 1.25 } as const;

interface Person {
  email: string;
  alias: string;
  token: string;
}

describe('/me, against Postgres and the Auth emulator', () => {
  let postgres: StartedPostgreSqlContainer | undefined;
  let emulator: FirebaseAuthEmulator | undefined;
  let database: Kysely<Database> | undefined;
  let app: NestFastifyApplication | undefined;
  const logs: string[] = [];
  let now = new Date();
  const clock: Clock = { now: () => now };

  function started() {
    if (emulator === undefined || database === undefined || app === undefined) {
      throw new Error('beforeAll did not finish.');
    }
    return { emulator, db: database, app };
  }

  beforeAll(async () => {
    [postgres, emulator] = await Promise.all([startPostgres(), startFirebaseAuthEmulator()]);
    const databaseUrl = await createEmptyDatabase(postgres, 'me');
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
    })
      .overrideProvider(CLOCK)
      .useValue(clock)
      .compile();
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

  beforeEach(() => {
    logs.length = 0;
    now = new Date();
  });

  let aliases = 0;

  /** An alias that no other test of the file has, because keys are never deleted (ADR-0013). */
  function newAlias(prefix: string): string {
    aliases += 1;
    return `${prefix}_${String(aliases)}`;
  }

  async function call(
    method: 'GET' | 'PATCH' | 'DELETE',
    url: string,
    token?: string,
    payload?: unknown,
  ) {
    return started().app.inject({
      method,
      url,
      headers: token === undefined ? {} : { authorization: `Bearer ${token}` },
      ...(payload === undefined ? {} : { payload: payload as object }),
    });
  }

  /**
   * A person who signed up at `at` with a new invitation, in Madrid, as the web does: the alias
   * changes for the first time at the sign-up (D-ALIASFIRST). With `verified`, the email is verified
   * and the token is a new one, which says so (ADR-0011).
   */
  async function newPerson(
    prefix: string,
    { at = new Date(), verified = true }: { at?: Date; verified?: boolean } = {},
  ): Promise<Person> {
    now = at;
    const invitationCode = newInvitationCode();
    await insertInvitation(started().db, invitationCode, {
      createdAt: new Date(at.getTime() - HOUR),
      expiresAt: new Date(at.getTime() + HOUR),
    });
    const email = `person-${randomUUID()}@example.com`;
    const alias = newAlias(prefix);
    const signUp = await started().app.inject({
      method: 'POST',
      url: '/accounts',
      payload: { invitationCode, email, password: PHRASE, alias, timeZone: 'Europe/Madrid' },
    });
    expect(signUp.statusCode).toBe(201);

    const { emulator } = started();
    let token = await emulator.signIn(email, PHRASE);
    if (verified) {
      await emulator.verifyEmail(email, token);
      token = await emulator.signIn(email, PHRASE);
    }
    return { email, alias, token };
  }

  /** The whole row of the account with `alias`, as the table has it. */
  async function rowOf(alias: string) {
    return started()
      .db.selectFrom('accounts')
      .selectAll()
      .where('alias', '=', alias)
      .executeTakeFirstOrThrow();
  }

  /** Neither the body of an answer nor the logs carry the token or the email of `person`. */
  function expectNothingOf(person: Person, body: string): void {
    for (const secret of [person.token, person.email]) {
      expect(body).not.toContain(secret);
      for (const line of logs) expect(line).not.toContain(secret);
    }
  }

  describe('GET /me', () => {
    // What T14 checks on the deployed demo.
    it('answers 401 with no session', async () => {
      const response = await call('GET', '/me');

      expect(response.statusCode).toBe(401);
      expect(response.json()).toEqual({ statusCode: 401, code: CODES.AUTHORIZATION_MISSING });
    });

    // D-PASSWORD: before the email is verified, `GET /me` is all that the account can call.
    it('answers the account that the sign-up created, also before its email is verified', async () => {
      // 1/12 at 00:30 in Madrid, and still 30/11 in UTC.
      const person = await newPerson('ana', {
        at: new Date('2026-11-30T23:30:00Z'),
        verified: false,
      });
      now = new Date('2026-12-02T10:00:00Z');

      const response = await call('GET', '/me', person.token);

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        alias: person.alias,
        emailVerified: false,
        timeZone: 'Europe/Madrid',
        pendingTimeZone: null,
        onboardingAnswer: null,
        // D-ALIASFIRST: 30 days from the local day of the sign-up in Madrid, 1/12, not 30/11.
        aliasChange: { allowed: false, firstAllowedOn: '2026-12-31' },
        // D-ACCSYNC: none until the first sign-in takes those of the device.
        accessibility: null,
        avatar: { kind: 'initial' },
      });
      expect(meResponseSchema.safeParse(response.json()).success).toBe(true);
      expectNothingOf(person, response.body);
    });

    it('says that the email is verified once the token says so', async () => {
      const person = await newPerson('ana');

      const response = await call('GET', '/me', person.token);

      expect(response.json()).toMatchObject({ alias: person.alias, emailVerified: true });
    });
  });

  describe('PATCH /me', () => {
    it('answers 403 to an account whose email is not verified yet, and changes nothing', async () => {
      const person = await newPerson('ana', { verified: false });
      const before = await rowOf(person.alias);

      const response = await call('PATCH', '/me', person.token, { onboardingAnswer: 'gusto' });

      expect(response.json()).toEqual({ statusCode: 403, code: CODES.EMAIL_NOT_VERIFIED });
      expect(await rowOf(person.alias)).toEqual(before);
    });

    // D-TZ: today keeps its zone, and the new one is in force from the next local midnight.
    it('schedules a new zone for the next local day, which then is in force', async () => {
      const person = await newPerson('ana', { at: new Date('2026-12-02T09:00:00Z') });
      // 2/12 at 23:30 in Madrid.
      now = new Date('2026-12-02T22:30:00Z');

      const response = await call('PATCH', '/me', person.token, {
        timeZone: 'america/mexico_city',
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({
        timeZone: 'Europe/Madrid',
        pendingTimeZone: { timeZone: 'America/Mexico_City', startsOn: '2026-12-03' },
      });
      expect(await rowOf(person.alias)).toMatchObject({
        time_zone: 'Europe/Madrid',
        pending_time_zone: 'America/Mexico_City',
        pending_time_zone_starts_on: '2026-12-03',
      });

      now = new Date('2026-12-02T22:59:59.999Z');
      expect((await call('GET', '/me', person.token)).json()).toMatchObject({
        timeZone: 'Europe/Madrid',
      });
      now = new Date('2026-12-02T23:00:00Z');
      expect((await call('GET', '/me', person.token)).json()).toMatchObject({
        timeZone: 'America/Mexico_City',
        pendingTimeZone: null,
      });
    });

    // D-TZ: asking for the zone in force again, as «Usar la de este dispositivo» does after a trip,
    // cancels the change that waits, and the row drops both of its columns.
    it('cancels a pending zone when asked for the zone in force', async () => {
      const person = await newPerson('ana', { at: new Date('2026-12-02T09:00:00Z') });
      now = new Date('2026-12-02T10:00:00Z');
      await call('PATCH', '/me', person.token, { timeZone: 'Asia/Tokyo' });

      const response = await call('PATCH', '/me', person.token, { timeZone: 'Europe/Madrid' });

      expect(response.json()).toMatchObject({ timeZone: 'Europe/Madrid', pendingTimeZone: null });
      expect(await rowOf(person.alias)).toMatchObject({
        time_zone: 'Europe/Madrid',
        pending_time_zone: null,
        pending_time_zone_starts_on: null,
      });
    });

    // D-ONBOARDINGAJUSTES: Ajustes shows the answer of 17a and lets the person change it.
    it('saves the answer of 17a, and changes it again', async () => {
      const person = await newPerson('ana');

      const first = await call('PATCH', '/me', person.token, { onboardingAnswer: 'gusto' });
      const second = await call('PATCH', '/me', person.token, { onboardingAnswer: 'diario' });

      expect(first.json()).toMatchObject({ onboardingAnswer: 'gusto' });
      expect(second.json()).toMatchObject({ onboardingAnswer: 'diario' });
      expect(await rowOf(person.alias)).toMatchObject({
        onboarding_answer: 'diario',
        time_zone: 'Europe/Madrid',
        pending_time_zone: null,
      });
    });

    // D-ACCSYNCAPI: the four choices travel whole, in the shape v1 of the column, and the last change
    // wins (D-ACCSYNC). Neither the zone nor the answer of 17a moves.
    it('saves the choices of ACC-1, replaces them with the next change, and gives them back', async () => {
      const person = await newPerson('ana');
      await call('PATCH', '/me', person.token, { onboardingAnswer: 'gusto' });

      const first = await call('PATCH', '/me', person.token, { accessibility: DARK_AND_LARGE });
      expect(first.statusCode).toBe(200);
      expect(first.json()).toMatchObject({ accessibility: DARK_AND_LARGE });
      expect(meResponseSchema.safeParse(first.json()).success).toBe(true);
      expect(await rowOf(person.alias)).toMatchObject({
        accessibility_preferences: { v: 1, ...DARK_AND_LARGE },
      });

      const second = await call('PATCH', '/me', person.token, { accessibility: LIGHT });
      expect(second.json()).toMatchObject({ accessibility: LIGHT });
      expect(await rowOf(person.alias)).toMatchObject({
        accessibility_preferences: { v: 1, ...LIGHT },
        onboarding_answer: 'gusto',
        time_zone: 'Europe/Madrid',
        pending_time_zone: null,
      });
      expect((await call('GET', '/me', person.token)).json()).toMatchObject({
        accessibility: LIGHT,
        onboardingAnswer: 'gusto',
      });
    });

    it('changes the zone and the answer of 17a, and leaves the choices of ACC-1 as they were', async () => {
      const person = await newPerson('ana', { at: new Date('2026-12-02T09:00:00Z') });
      now = new Date('2026-12-02T10:00:00Z');
      await call('PATCH', '/me', person.token, { accessibility: DARK_AND_LARGE });

      const response = await call('PATCH', '/me', person.token, {
        timeZone: 'Asia/Tokyo',
        onboardingAnswer: 'diario',
      });

      expect(response.json()).toMatchObject({
        accessibility: DARK_AND_LARGE,
        onboardingAnswer: 'diario',
        pendingTimeZone: { timeZone: 'Asia/Tokyo' },
      });
      expect(await rowOf(person.alias)).toMatchObject({
        accessibility_preferences: { v: 1, ...DARK_AND_LARGE },
      });
    });

    it.each([
      ['a zone that is not IANA', { timeZone: 'Mars/Olympus' }, CODES.TIME_ZONE_INVALID],
      [
        'a text size that is not one of ACC-1',
        { accessibility: { ...LIGHT, textScale: 3 } },
        CODES.REQUEST_BODY_INVALID,
      ],
      [
        'only some of the choices of ACC-1',
        { accessibility: { theme: 'dark' } },
        CODES.REQUEST_BODY_INVALID,
      ],
      [
        'an answer that is not one of 17a',
        { onboardingAnswer: 'nunca' },
        CODES.REQUEST_BODY_INVALID,
      ],
      ['a field that is not in the contract', { alias: 'otro' }, CODES.REQUEST_BODY_INVALID],
    ])('answers 400 to %s, and changes nothing', async (_name, body, code) => {
      const person = await newPerson('ana');
      const before = await rowOf(person.alias);

      const response = await call('PATCH', '/me', person.token, body);

      expect(response.json()).toEqual({ statusCode: 400, code });
      expect(await rowOf(person.alias)).toEqual(before);
    });
  });

  // `/me` takes the account from the token, so another account is out of reach: there is no id to
  // send, and a body that names one is refused.
  describe('another account', () => {
    it('is never read nor changed through the session of someone else', async () => {
      const ana = await newPerson('ana');
      const bea = await newPerson('bea');
      const beaBefore = await rowOf(bea.alias);

      const changed = await call('PATCH', '/me', ana.token, {
        timeZone: 'Asia/Tokyo',
        onboardingAnswer: 'diario',
      });
      const naming = await call('PATCH', '/me', ana.token, {
        id: beaBefore.id,
        onboardingAnswer: 'gusto',
      });
      const asAna = await call('GET', '/me', ana.token);
      const asBea = await call('GET', '/me', bea.token);

      expect(changed.json()).toMatchObject({ alias: ana.alias, onboardingAnswer: 'diario' });
      expect(naming.json()).toEqual({ statusCode: 400, code: CODES.REQUEST_BODY_INVALID });
      expect(asAna.json()).toMatchObject({ alias: ana.alias });
      expect(asBea.json()).toMatchObject({
        alias: bea.alias,
        onboardingAnswer: null,
        pendingTimeZone: null,
      });
      expect(await rowOf(bea.alias)).toEqual(beaBefore);
      expect(asAna.body).not.toContain(beaBefore.id);
    });
  });

  // An account deleted after the guard let the request through (ADR-0011): the port finds no row,
  // with a lock or without, and the use cases answer `ACCOUNT_NOT_FOUND`.
  it('finds no account for an id without a row, with or without a lock', async () => {
    const store = started().app.get<AccountSettingsStore>(ACCOUNT_SETTINGS_STORE);
    const id = randomUUID();

    await expect(store.read(id)).resolves.toBeUndefined();
    await expect(
      store.inTransaction((transaction) => transaction.lock(id)),
    ).resolves.toBeUndefined();
  });

  // The row is locked while a change works on it, and each change writes only what it was sent, so
  // the changes that the same account sends at once all stay.
  it('keeps the changes that the same account sends at once', async () => {
    const person = await newPerson('ana', { at: new Date('2026-12-02T09:00:00Z') });
    now = new Date('2026-12-02T10:00:00Z');

    const answers = await Promise.all([
      call('PATCH', '/me', person.token, { timeZone: 'Europe/Lisbon' }),
      call('PATCH', '/me', person.token, { onboardingAnswer: 'gusto' }),
      call('PATCH', '/me', person.token, { accessibility: LIGHT }),
    ]);

    expect(answers.map((answer) => answer.statusCode)).toEqual([200, 200, 200]);
    expect(await rowOf(person.alias)).toMatchObject({
      time_zone: 'Europe/Madrid',
      pending_time_zone: 'Europe/Lisbon',
      pending_time_zone_starts_on: '2026-12-03',
      onboarding_answer: 'gusto',
      accessibility_preferences: { v: 1, ...LIGHT },
    });
  });

  // ADR-0013 § 7, with D-ALIASCHANGE, D-ALIASFREQ, D-ALIASFIRST and D-FRESHSESSION.
  describe('PATCH /me/alias', () => {
    // 1/12 at 00:30 in Madrid, and still 30/11 in UTC: the next change opens at 00:00 of 31/12 in
    // Madrid. Counted in UTC days, it would open an hour earlier.
    const SIGNED_UP_AT = new Date('2026-11-30T23:30:00Z');
    const LAST_INSTANT_BEFORE = new Date('2026-12-30T22:59:59.999Z');
    const FIRST_INSTANT = new Date('2026-12-30T23:00:00Z');

    function changeAlias(person: Person, alias: string) {
      return call('PATCH', '/me/alias', person.token, { alias });
    }

    /** Whether `alias_keys` has the key of `alias`, active or retired (ADR-0013 § 6). */
    async function keyKept(alias: string): Promise<boolean> {
      const row = await started()
        .db.selectFrom('alias_keys')
        .select('key')
        .where('key', '=', keyOf(alias))
        .executeTakeFirst();
      return row !== undefined;
    }

    // D-READMEALIAS: the row says it is the README account, and nobody may change its alias.
    it('refuses the README account with 403, keeps no key, and still lets PATCH /me through', async () => {
      const person = await newPerson('demo', { at: SIGNED_UP_AT });
      await started()
        .db.updateTable('accounts')
        .set({ deletion_protected: true })
        .where('alias', '=', person.alias)
        .execute();
      const wanted = newAlias('otra');
      now = FIRST_INSTANT;

      const refused = await changeAlias(person, wanted);

      expect(refused.json()).toEqual({ statusCode: 403, code: CODES.ACCOUNT_PROTECTED });
      expect(await keyKept(wanted)).toBe(false);
      expect(await rowOf(person.alias)).toMatchObject({ alias_changed_at: SIGNED_UP_AT });
      const answered = await call('PATCH', '/me', person.token, { onboardingAnswer: 'gusto' });
      expect(answered.statusCode).toBe(200);
      expectNothingOf(person, refused.body);
    });

    it('refuses a change until 00:00 of the 30th local day, and takes one from then', async () => {
      const person = await newPerson('ana', { at: SIGNED_UP_AT });
      const wanted = newAlias('ana.nueva');

      now = LAST_INSTANT_BEFORE;
      const early = await changeAlias(person, wanted);
      expect(early.json()).toEqual({ statusCode: 409, code: CODES.ALIAS_CHANGE_TOO_SOON });
      expect(await keyKept(wanted)).toBe(false);
      expect(await rowOf(person.alias)).toMatchObject({ alias_changed_at: SIGNED_UP_AT });

      now = FIRST_INSTANT;
      const onTime = await changeAlias(person, wanted.toUpperCase());
      expect(onTime.statusCode).toBe(200);
      expect(onTime.json()).toMatchObject({
        alias: wanted,
        aliasChange: { allowed: false, firstAllowedOn: '2027-01-30' },
      });
      expect(meResponseSchema.safeParse(onTime.json()).success).toBe(true);
      expect(await rowOf(wanted)).toMatchObject({
        alias_key: keyOf(wanted),
        alias_changed_at: FIRST_INSTANT,
      });
      expectNothingOf(person, onTime.body);
    });

    // D-ALIASCHANGE and PO-21.2: the old alias is retired for good, for everyone.
    it('never frees the old alias, neither for someone else nor for its old owner', async () => {
      const ana = await newPerson('ana', { at: SIGNED_UP_AT });
      const bea = await newPerson('bea', { at: SIGNED_UP_AT });
      const old = ana.alias;
      now = FIRST_INSTANT;
      expect((await changeAlias(ana, newAlias('ana.otra'))).statusCode).toBe(200);

      const byBea = await changeAlias(bea, old);
      now = new Date('2027-03-01T12:00:00Z');
      const byAna = await changeAlias(ana, old);

      for (const answer of [byBea, byAna]) {
        expect(answer.json()).toEqual({ statusCode: 409, code: CODES.ALIAS_UNAVAILABLE });
      }
      expect(await keyKept(old)).toBe(true);
    });

    // Rule 5 of ADR-0013 § 2: the key decides, and the answer never says which alias it met.
    it.each([
      ['as it is', (alias: string) => alias],
      ['in capitals', (alias: string) => alias.toUpperCase()],
      ['confusable with it, «rn» for «m»', (alias: string) => alias.replace('m', 'rn')],
    ])('refuses an alias in use, written %s, and changes nothing', async (_name, written) => {
      const marta = await newPerson('marta', { at: SIGNED_UP_AT });
      const ana = await newPerson('ana', { at: SIGNED_UP_AT });
      now = FIRST_INSTANT;

      const answer = await changeAlias(ana, written(marta.alias));

      expect(answer.json()).toEqual({ statusCode: 409, code: CODES.ALIAS_UNAVAILABLE });
      expect(await rowOf(ana.alias)).toMatchObject({ alias_changed_at: SIGNED_UP_AT });
      expect(answer.body).not.toContain(marta.alias);
    });

    // A resend after a lost answer must not fail, within the 30 days too.
    it('changes nothing when asked for the alias that the account already has', async () => {
      const person = await newPerson('ana', { at: SIGNED_UP_AT });
      now = FIRST_INSTANT;
      const wanted = newAlias('ana.nueva');
      expect((await changeAlias(person, wanted)).statusCode).toBe(200);
      const before = await rowOf(wanted);

      now = new Date('2027-01-02T12:00:00Z');
      const resent = await changeAlias(person, wanted);

      expect(resent.statusCode).toBe(200);
      expect(resent.json()).toMatchObject({ alias: wanted, aliasChange: { allowed: false } });
      expect(await rowOf(wanted)).toEqual(before);
    });

    // Its key is the account's own, and a key that exists is not available (rule 5).
    it('refuses a form confusable with the alias that the account already has', async () => {
      const person = await newPerson('marta', { at: SIGNED_UP_AT });
      now = FIRST_INSTANT;

      const answer = await changeAlias(person, person.alias.replace('m', 'rn'));

      expect(answer.json()).toEqual({ statusCode: 409, code: CODES.ALIAS_UNAVAILABLE });
      expect(await rowOf(person.alias)).toMatchObject({ alias_changed_at: SIGNED_UP_AT });
    });

    it('answers 400 with the code of the rule, and 403 to an email not verified yet', async () => {
      const verified = await newPerson('ana', { at: SIGNED_UP_AT });
      const unverified = await newPerson('bea', { at: SIGNED_UP_AT, verified: false });
      now = FIRST_INSTANT;

      expect((await changeAlias(verified, 'fan_de_cocotta')).json()).toEqual({
        statusCode: 400,
        code: CODES.ALIAS_RESERVED,
      });
      expect((await changeAlias(unverified, newAlias('bea.nueva'))).json()).toEqual({
        statusCode: 403,
        code: CODES.EMAIL_NOT_VERIFIED,
      });
    });

    it('changes the alias of the session and of no other account', async () => {
      const ana = await newPerson('ana', { at: SIGNED_UP_AT });
      const bea = await newPerson('bea', { at: SIGNED_UP_AT });
      const beaBefore = await rowOf(bea.alias);
      now = FIRST_INSTANT;

      const naming = await call('PATCH', '/me/alias', ana.token, {
        id: beaBefore.id,
        alias: newAlias('ana.nueva'),
      });
      const changed = await changeAlias(ana, newAlias('ana.nueva'));

      expect(naming.json()).toEqual({ statusCode: 400, code: CODES.REQUEST_BODY_INVALID });
      expect(changed.statusCode).toBe(200);
      expect(await rowOf(bea.alias)).toEqual(beaBefore);
    });

    // The primary key of `alias_keys`: the second insert waits for the first, and finds it taken.
    it('gives a new alias to only one of two accounts that ask for it at once', async () => {
      const ana = await newPerson('ana', { at: SIGNED_UP_AT });
      const bea = await newPerson('bea', { at: SIGNED_UP_AT });
      now = FIRST_INSTANT;
      const wanted = newAlias('disputado');

      const answers = await Promise.all([changeAlias(ana, wanted), changeAlias(bea, wanted)]);

      expect(answers.map((answer) => answer.statusCode).sort()).toEqual([200, 409]);
      expect(answers.find((answer) => answer.statusCode === 409)?.json()).toEqual({
        statusCode: 409,
        code: CODES.ALIAS_UNAVAILABLE,
      });
      const owners = await started()
        .db.selectFrom('accounts')
        .select('id')
        .where('alias', '=', wanted)
        .execute();
      expect(owners).toHaveLength(1);
    });

    // The lock of the row: the second change waits, and then finds the 30 days started again.
    it('lets only one of two changes that the same account sends at once through', async () => {
      const person = await newPerson('ana', { at: SIGNED_UP_AT });
      now = FIRST_INSTANT;
      const wanted = [newAlias('primera'), newAlias('segunda')];

      const answers = await Promise.all(wanted.map((alias) => changeAlias(person, alias)));

      expect(answers.map((answer) => answer.statusCode).sort()).toEqual([200, 409]);
      const won = answers.findIndex((answer) => answer.statusCode === 200);
      expect(answers[1 - won]?.json()).toEqual({
        statusCode: 409,
        code: CODES.ALIAS_CHANGE_TOO_SOON,
      });
      expect(await keyKept(wanted[won] ?? '')).toBe(true);
      expect(await keyKept(wanted[1 - won] ?? '')).toBe(false);
    });
  });

  // ADR-0011, «Borrar la cuenta»: D-DELETE, D-DELETERECENT and D-DELETEAPI.
  describe('DELETE /me', () => {
    const MINUTE = 60 * 1000;

    /** When the token of `person` says that it signed in: `auth_time`, in whole seconds. */
    function signedInAt(person: Person): Date {
      const payload = person.token.split('.')[1] ?? '';
      const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
        auth_time: number;
      };
      return new Date(claims.auth_time * 1000);
    }

    /** A person whose last sign-in was `ago` milliseconds before the clock of the API. */
    async function personSignedIn(prefix: string, ago: number): Promise<Person> {
      const person = await newPerson(prefix);
      now = new Date(signedInAt(person).getTime() + ago);
      return person;
    }

    async function idOf(person: Person): Promise<string> {
      return (await rowOf(person.alias)).id;
    }

    async function rowExists(id: string): Promise<boolean> {
      const row = await started()
        .db.selectFrom('accounts')
        .select('id')
        .where('id', '=', id)
        .executeTakeFirst();
      return row !== undefined;
    }

    async function keyKept(alias: string): Promise<boolean> {
      const row = await started()
        .db.selectFrom('alias_keys')
        .select('key')
        .where('key', '=', keyOf(alias))
        .executeTakeFirst();
      return row !== undefined;
    }

    /** Whether Identity Platform still lets `person` sign in. */
    async function canSignIn(person: Person): Promise<boolean> {
      return started()
        .emulator.signIn(person.email, PHRASE)
        .then(
          () => true,
          () => false,
        );
    }

    it('deletes the row and the user, keeps the key of the alias, and answers 204', async () => {
      const bea = await newPerson('bea');
      const ana = await personSignedIn('ana', MINUTE);
      const id = await idOf(ana);

      const response = await call('DELETE', '/me', ana.token);

      expect(response.statusCode).toBe(204);
      expect(response.body).toBe('');
      expect(await rowExists(id)).toBe(false);
      expect(await canSignIn(ana)).toBe(false);
      // ADR-0013 § 6: the alias of a deleted account is retired, never freed.
      expect(await keyKept(ana.alias)).toBe(true);
      expect(await rowExists(await idOf(bea))).toBe(true);
      expect(await canSignIn(bea)).toBe(true);
      expectNothingOf(ana, response.body);
      // Its token no longer opens a session: the row is gone (ADR-0011).
      expect((await call('GET', '/me', ana.token)).statusCode).toBe(401);
    });

    // D-KEEPPHOTOS: nothing in the row leads back to the person.
    it('leaves a public recipe behind with no account, and answers 204', async () => {
      const ana = await personSignedIn('ana', MINUTE);
      const { db } = started();
      const { id } = await db
        .insertInto('recipes')
        .values({
          account_id: await idOf(ana),
          title: 'Croquetas',
          steps: ['Mezclar'],
          difficulty: 'easy',
          published_at: new Date(),
        })
        .returning('id')
        .executeTakeFirstOrThrow();

      expect((await call('DELETE', '/me', ana.token)).statusCode).toBe(204);

      const left = await db.selectFrom('recipes').select(['id', 'account_id']).execute();
      expect(left).toEqual([{ id, account_id: null }]);
      await db.deleteFrom('recipes').execute();
    });

    // Nothing listens where this test says that the photos are (`NO_PHOTO_STORAGE`).
    it('deletes the account and its recipes when the storage of the photos is down, and notes them', async () => {
      const ana = await personSignedIn('ana', MINUTE);
      const id = await idOf(ana);
      const photoKey = randomUUID();
      const { db } = started();
      await db
        .insertInto('recipes')
        .values({ account_id: id, title: 'Croquetas', photo_key: photoKey })
        .execute();

      expect((await call('DELETE', '/me', ana.token)).statusCode).toBe(204);

      expect(await rowExists(id)).toBe(false);
      expect(await db.selectFrom('recipes').select('id').execute()).toEqual([]);
      const notes = await db.selectFrom('discarded_photos').select('key').execute();
      expect(notes).toEqual([{ key: photoKey }]);
      expect(logs.join('\n')).not.toContain(photoKey);
    });

    // D-DELETERECENT: 5 minutes at most, the limit included.
    it('takes a sign-in of exactly 5 minutes ago', async () => {
      const ana = await personSignedIn('ana', 5 * MINUTE);
      const id = await idOf(ana);

      expect((await call('DELETE', '/me', ana.token)).statusCode).toBe(204);
      expect(await rowExists(id)).toBe(false);
    });

    it('refuses a sign-in a millisecond older with 403 and its own code, and deletes nothing', async () => {
      const ana = await personSignedIn('ana', 5 * MINUTE + 1);
      const id = await idOf(ana);

      const response = await call('DELETE', '/me', ana.token);

      expect(response.json()).toEqual({ statusCode: 403, code: CODES.SIGN_IN_NOT_RECENT });
      expect(await rowExists(id)).toBe(true);
      expect(await canSignIn(ana)).toBe(true);
      expectNothingOf(ana, response.body);
    });

    // D-DELETE: anyone may hold the password of the README account.
    it('refuses the README account with 403, and keeps its row and its user', async () => {
      const ana = await personSignedIn('demo', MINUTE);
      await started()
        .db.updateTable('accounts')
        .set({ deletion_protected: true })
        .where('alias', '=', ana.alias)
        .execute();

      const response = await call('DELETE', '/me', ana.token);

      expect(response.json()).toEqual({ statusCode: 403, code: CODES.ACCOUNT_PROTECTED });
      expect(await rowExists(await idOf(ana))).toBe(true);
      expect(await canSignIn(ana)).toBe(true);
    });

    it('answers 403 to an account whose email is not verified yet, and deletes nothing', async () => {
      const ana = await newPerson('ana', { verified: false });
      now = new Date(signedInAt(ana).getTime() + MINUTE);

      const response = await call('DELETE', '/me', ana.token);

      expect(response.json()).toEqual({ statusCode: 403, code: CODES.EMAIL_NOT_VERIFIED });
      expect(await rowExists(await idOf(ana))).toBe(true);
    });

    it('answers 401 to a session revoked after it signed in, and deletes nothing', async () => {
      const ana = await personSignedIn('ana', MINUTE);
      const id = await idOf(ana);
      // Revoking counts in whole seconds: a sign-in in the same second would still pass (T5).
      await vi.waitFor(
        () => {
          expect(Date.now()).toBeGreaterThanOrEqual(signedInAt(ana).getTime() + 1000);
        },
        { timeout: 10_000, interval: 100 },
      );
      await started().app.get<IdentityProvider>(IDENTITY_PROVIDER).revokeRefreshTokens(id);

      const response = await call('DELETE', '/me', ana.token);

      expect(response.json()).toEqual({ statusCode: 401, code: CODES.IDENTITY_TOKEN_REVOKED });
      expect(await rowExists(id)).toBe(true);
    });

    // ADR-0011: Identity Platform fails inside the transaction, so nothing is deleted, and the
    // person can try again.
    it('rolls the row back when Identity Platform fails, and deletes it on the next try', async () => {
      const ana = await personSignedIn('ana', MINUTE);
      const id = await idOf(ana);
      const identity = started().app.get<IdentityProvider>(IDENTITY_PROVIDER);
      const deleteUser = vi
        .spyOn(identity, 'deleteUser')
        .mockRejectedValueOnce(new CodedError(CODES.IDENTITY_PROVIDER_UNAVAILABLE));

      try {
        const refused = await call('DELETE', '/me', ana.token);

        expect(refused.json()).toEqual({
          statusCode: 503,
          code: CODES.IDENTITY_PROVIDER_UNAVAILABLE,
        });
        expect(await rowExists(id)).toBe(true);
        expect(await canSignIn(ana)).toBe(true);

        expect((await call('DELETE', '/me', ana.token)).statusCode).toBe(204);
        expect(await rowExists(id)).toBe(false);
        expect(await canSignIn(ana)).toBe(false);
      } finally {
        deleteUser.mockRestore();
      }
    });

    // The lock of the row: the second waits, and then finds no account, or the guard already finds
    // no user. A 401 either way, and the account is deleted once.
    it('deletes the account once when it is asked twice at once', async () => {
      const ana = await personSignedIn('ana', MINUTE);
      const id = await idOf(ana);

      const answers = await Promise.all([
        call('DELETE', '/me', ana.token),
        call('DELETE', '/me', ana.token),
      ]);

      expect(answers.map((answer) => answer.statusCode).sort()).toEqual([204, 401]);
      expect(await rowExists(id)).toBe(false);
      expect(await keyKept(ana.alias)).toBe(true);
    });
  });
});
