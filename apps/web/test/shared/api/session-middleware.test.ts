import { afterEach, describe, expect, it, vi } from 'vitest';

import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession, type IdentityUser } from '../../../src/shared/session/session';
import { SENTINEL_TOKEN, fakeIdentity, fakeUser, settle } from '../session/fake-identity';

const API = 'http://api.test';

/** The body of a 401 of the guard (ADR-0011, «El cuerpo de los errores»). */
const REFUSED = { statusCode: 401, code: 'IDENTITY_TOKEN_EXPIRED' };

function answer(status: number, body: unknown = { status: 'ok' }): Response {
  return Response.json(body, { status });
}

/** The network: each request gets the next answer, and the last one once they run out. */
function network(...answers: (() => Response | Promise<Response>)[]) {
  let next = 0;
  const fetch = vi.fn<(request: Request) => Promise<Response>>(() => {
    const respond = answers[Math.min(next, answers.length - 1)] ?? (() => answer(200));
    next += 1;
    return Promise.resolve(respond());
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

/** The `Authorization` header of each request that left, in order. */
function authorizationSent(fetch: ReturnType<typeof network>): (string | null)[] {
  return fetch.mock.calls.map(([request]) => request.headers.get('Authorization'));
}

/**
 * A session that follows a stand-in of the SDK, with the reporter of the page, and the client that
 * the page builds with it. The client takes the network that is stubbed when it is built.
 */
async function sessionAnd(user: IdentityUser | null | 'unknown') {
  const identity = fakeIdentity();
  const reportError = vi.fn<ReportHandledError>();
  const session = createSession(() => Promise.resolve(identity.auth), reportError);
  session.follow();
  await settle();
  if (user !== 'unknown') identity.emit(user);
  return { identity, session, reportError, client: createApiClient(API, session) };
}

// ADR-0011: the ID token of the person signed in goes in `Authorization: Bearer <token>`, asked to
// the SDK before each request, and a 401 of the API to that session is the signal of c15.
describe('the API client with the session', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('Authorization', () => {
    it('is sent with the ID token of the person signed in, as Bearer and the token', async () => {
      const fetch = network(() => answer(200));
      const { client } = await sessionAnd(fakeUser());

      await client.GET('/me');

      expect(authorizationSent(fetch)).toEqual([`Bearer ${SENTINEL_TOKEN}`]);
    });

    it('is not sent while no one is signed in', async () => {
      const fetch = network(() => answer(200));
      const { client } = await sessionAnd(null);

      await client.GET('/health');

      expect(authorizationSent(fetch)).toEqual([null]);
    });

    it('is not sent once the person signs out', async () => {
      const fetch = network(() => answer(200));
      const person = fakeUser();
      const { client, identity } = await sessionAnd(person);

      identity.emit(null);
      await client.GET('/health');

      expect(authorizationSent(fetch)).toEqual([null]);
      expect(person.getIdToken).not.toHaveBeenCalled();
    });

    it('is not sent while the page does not know the session yet', async () => {
      const fetch = network(() => answer(200));
      const { client } = await sessionAnd('unknown');

      await client.GET('/health');

      expect(authorizationSent(fetch)).toEqual([null]);
    });

    it('is not sent without a session at all, as for the status of the API', async () => {
      const fetch = network(() => answer(200));

      await createApiClient(API).GET('/health');

      expect(authorizationSent(fetch)).toEqual([null]);
    });

    // The SDK gives its token from its cache, and renews it when it is about to expire: the client
    // keeps no copy, and never forces a renewal, which costs a request to Google each time.
    it('carries a token asked to the SDK before each request, never forced and never kept', async () => {
      const fetch = network(() => answer(200));
      const person = fakeUser({ tokens: ['first-token', 'second-token'] });
      const { client } = await sessionAnd(person);

      await client.GET('/me');
      await client.GET('/me');

      expect(person.getIdToken.mock.calls).toEqual([[], []]);
      expect(authorizationSent(fetch)).toEqual(['Bearer first-token', 'Bearer second-token']);
    });

    it('is never sent to another site, even if a request names one', async () => {
      const fetch = network(() => answer(200));
      const person = fakeUser();
      const { client } = await sessionAnd(person);

      await client.GET('/health', { baseUrl: 'http://elsewhere.test' });

      expect(authorizationSent(fetch)).toEqual([null]);
      expect(person.getIdToken).not.toHaveBeenCalled();
    });
  });

  describe('a 401 (c15)', () => {
    it('marks the session expired when it answers a request that carried its token', async () => {
      network(() => answer(401, REFUSED));
      const { client, session } = await sessionAnd(fakeUser());

      await client.GET('/me');

      expect(session.state()).toEqual({ status: 'signed-in', emailVerified: true, expired: true });
    });

    it.each([[200], [403], [503]])('does not mark it on a %i', async (status) => {
      network(() => answer(status, { statusCode: status, code: 'EMAIL_NOT_VERIFIED' }));
      const { client, session } = await sessionAnd(fakeUser());

      await client.GET('/me');

      expect(session.state()).toMatchObject({ status: 'signed-in', expired: false });
    });

    it('marks nothing while no one is signed in', async () => {
      network(() => answer(401, { statusCode: 401, code: 'AUTHORIZATION_MISSING' }));
      const { client, session } = await sessionAnd(null);

      await client.GET('/me');

      expect(session.state()).toEqual({ status: 'signed-out' });
    });

    // A request of one session answered after another person signed in says nothing about the
    // new session, which would otherwise show «Tu sesión ha caducado» at once.
    it('leaves alone a session that started after the request left', async () => {
      let respond: (response: Response) => void = () => undefined;
      network(
        () =>
          new Promise<Response>((resolve) => {
            respond = resolve;
          }),
      );
      const { client, session, identity } = await sessionAnd(fakeUser());

      const request = client.GET('/me');
      await settle();
      identity.emit(fakeUser());
      respond(answer(401, REFUSED));
      await request;

      expect(session.state()).toMatchObject({ status: 'signed-in', expired: false });
    });
  });

  describe('the token', () => {
    // The SDK may fail to renew the token, as without network. Its error may name the person, so the
    // request does not leave and the client fails with a code and nothing else.
    it('fails with a code and no cause when the SDK cannot give it, and sends nothing', async () => {
      const fetch = network(() => answer(200));
      const person = fakeUser();
      person.getIdToken.mockRejectedValue(
        new Error(`auth/network-request-failed for marta@example.com, ${SENTINEL_TOKEN}`),
      );
      const { client, reportError } = await sessionAnd(person);

      const failure: unknown = await client.GET('/me').catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(CodedError);
      expect((failure as CodedError).code).toBe(CODES.IDENTITY_TOKEN_UNAVAILABLE);
      expect((failure as CodedError).message).toBe(CODES.IDENTITY_TOKEN_UNAVAILABLE);
      expect((failure as CodedError).cause).toBeUndefined();
      expect(fetch).not.toHaveBeenCalled();
      expect(reportError).not.toHaveBeenCalled();
    });

    it('never reaches the console, the reporter or what the client gives back', async () => {
      const writes = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) =>
        vi.spyOn(console, level).mockImplementation(() => undefined),
      );
      network(
        () => answer(200, { id: 'me' }),
        () => answer(401, REFUSED),
      );
      const { client, reportError } = await sessionAnd(fakeUser());

      const answers = [await client.GET('/me'), await client.GET('/me')];

      const seen = JSON.stringify([
        answers.map(({ data, error }) => ({ data, error })),
        reportError.mock.calls,
        writes.map((write) => write.mock.calls),
      ]);
      expect(seen).not.toContain(SENTINEL_TOKEN);
      expect(reportError).not.toHaveBeenCalled();
    });
  });
});
