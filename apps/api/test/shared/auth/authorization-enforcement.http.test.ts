import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { Access } from '../../../src/shared/auth/access.js';
import {
  AUTHORIZATION_MATRIX,
  type AuthorizationEntry,
} from '../../../src/shared/auth/authorization-matrix.js';
import { CODES } from '../../../src/shared/errors/codes.js';
import { fakeAccountSettingsStore, settingsOf } from '../../support/account-settings-fakes.js';
import { fakeAccounts, fakeIdentity, identityOf } from '../../support/fakes.js';
import { testingAppModule } from '../../support/testing-app.js';

const ACCOUNT = '6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';

// The codes with which the guard refuses a request. Any other answer means that it let it through,
// whatever the route did next.
const REFUSALS: string[] = [
  CODES.AUTHORIZATION_MISSING,
  CODES.AUTHORIZATION_MALFORMED,
  CODES.ACCOUNT_NOT_FOUND,
  CODES.EMAIL_NOT_VERIFIED,
  CODES.IDENTITY_TOKEN_REVOKED,
];

/** The path with a made-up value in each of its parameters, as `/recipes/{id}`. */
function concrete(path: string): string {
  return path.replace(/\{[^}]+\}/g, '00000000-0000-4000-8000-000000000000');
}

// The matrix says what each endpoint asks for; the decorators of its route say what the guard does.
// This walks the matrix against the routes of `AppModule`, so that the two cannot disagree: a route
// that forgot `@Public()`, or that has it and should not, fails here.
describe('Each endpoint of the matrix, against the guard of the running routes', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    const moduleRef = await testingAppModule({
      identity: fakeIdentity({
        unverified: identityOf(ACCOUNT, false),
        verified: identityOf(ACCOUNT, true),
        // Revoked since it was issued: only a route that asks with `checkRevoked` refuses it.
        revoked: { revokedSession: identityOf(ACCOUNT, true) },
      }),
      accounts: fakeAccounts([ACCOUNT]),
      // So that a route of `/me` that the guard lets through answers as it would, not with the
      // `ACCOUNT_NOT_FOUND` of a row that the stand-in does not have.
      accountSettings: fakeAccountSettingsStore({ [ACCOUNT]: settingsOf('cook_of_the_test') })
        .store,
    }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: false,
    });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
  });

  /** The code with which the guard refused the request, or `undefined` if it let it through. */
  async function refusalOf(
    { method, path }: AuthorizationEntry,
    token?: string,
  ): Promise<string | undefined> {
    const response = await app.inject({
      method,
      url: concrete(path),
      headers: token === undefined ? {} : { authorization: `Bearer ${token}` },
    });
    const code = codeIn(response.body);
    return code !== undefined && REFUSALS.includes(code) ? code : undefined;
  }

  /** The `code` of a JSON body, if it has one. A route may answer with no body, or with text. */
  function codeIn(body: string): string | undefined {
    try {
      const parsed = JSON.parse(body) as { code?: unknown } | null;
      return typeof parsed?.code === 'string' ? parsed.code : undefined;
    } catch {
      return undefined;
    }
  }

  it.each(AUTHORIZATION_MATRIX)(
    '$method $path asks for what the matrix says: $access',
    async (entry) => {
      const withoutSession = await refusalOf(entry);
      const unverified = await refusalOf(entry, 'unverified');
      const verified = await refusalOf(entry, 'verified');
      const revoked = await refusalOf(entry, 'revoked');

      const expected: Record<Access, object> = {
        public: {
          withoutSession: undefined,
          unverified: undefined,
          verified: undefined,
          revoked: undefined,
        },
        'signed-in': {
          withoutSession: CODES.AUTHORIZATION_MISSING,
          unverified: undefined,
          verified: undefined,
          revoked: undefined,
        },
        verified: {
          withoutSession: CODES.AUTHORIZATION_MISSING,
          unverified: CODES.EMAIL_NOT_VERIFIED,
          verified: undefined,
          revoked: undefined,
        },
        'fresh-session': {
          withoutSession: CODES.AUTHORIZATION_MISSING,
          unverified: CODES.EMAIL_NOT_VERIFIED,
          verified: undefined,
          revoked: CODES.IDENTITY_TOKEN_REVOKED,
        },
      };
      expect({ withoutSession, unverified, verified, revoked }).toEqual(expected[entry.access]);
    },
  );
});
