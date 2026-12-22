import type { HealthResponse } from '@cocotta/contracts';
import { Logger } from '@nestjs/common';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { deleteApp, getApps } from 'firebase-admin/app';
import type { Kysely } from 'kysely';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FirebaseIdentityProvider } from '../src/accounts/adapters/identity/firebase-identity-provider.js';
import { IdentityModule } from '../src/accounts/adapters/identity/identity.module.js';
import { IDENTITY_PROVIDER } from '../src/accounts/application/ports/identity-provider.js';
import { createApp } from '../src/create-app.js';
import { GetHealth } from '../src/health/application/use-cases/get-health.js';
import type { Database } from '../src/shared/database/database.js';
import { DATABASE } from '../src/shared/database/database.module.js';
import { CodedError } from '../src/shared/errors/coded-error.js';
import { CODES } from '../src/shared/errors/codes.js';
import { corsOptions } from '../src/shared/http/cors.js';
import { NO_PHOTO_STORAGE } from './support/photo-fakes.js';

// Nothing listens on port 1: a request that needed the database would fail.
const UNREACHABLE_DATABASE = 'postgres://user:password@127.0.0.1:1/unused';
const WEB_ORIGIN = 'https://web.cocotta.test';
// Never Google: `beforeEach` replaces the check of the connection, which runs against the emulator in
// the integration tests and in Compose, and `/health` does not use the Firebase app.
const IDENTITY = { projectId: 'demo-cocotta' };

// `createApp` is what `main.ts` runs, before it listens. These tests build the same app, so that
// removing one of its steps fails here, and `main.ts` is left with reading the environment.
describe('createApp', () => {
  let app: NestFastifyApplication | undefined;

  beforeEach(() => {
    vi.spyOn(FirebaseIdentityProvider.prototype, 'checkConnection').mockResolvedValue();
  });

  async function start(): Promise<NestFastifyApplication> {
    app = await createApp(
      {
        databaseUrl: UNREACHABLE_DATABASE,
        identity: IDENTITY,
        photos: NO_PHOTO_STORAGE,
        cors: corsOptions(WEB_ORIGIN),
      },
      { logger: false },
    );
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    return app;
  }

  afterEach(async () => {
    vi.restoreAllMocks();
    await app?.close();
    app = undefined;
  });

  // D-RATELIMIT: whoever sends too much is refused before any guard, also without a session.
  it('refuses an address that sends more requests in a minute than it may', async () => {
    const started = await start();
    const from = { 'x-forwarded-for': '203.0.113.7' };
    const statuses: number[] = [];
    // Until the first refusal: the bucket fills again a little while they go, more on a slow machine.
    // Twice the limit is far more than a minute of refills could ever add.
    while (statuses.at(-1) !== 429 && statuses.length < 1_200) {
      statuses.push(
        (await started.inject({ method: 'GET', url: '/me', headers: from })).statusCode,
      );
    }
    expect(statuses.slice(0, 600)).toEqual(Array.from({ length: 600 }, () => 401));
    expect(statuses.at(-1)).toBe(429);
    expect(
      (await started.inject({ method: 'GET', url: '/health', headers: from })).statusCode,
    ).toBe(200);
  });

  // The pool connects on the first query, and `/health` sends none: the API starts, and says it is
  // up, while Neon is still waking up or before the database answers at all.
  it('starts and answers /health without reaching the database', async () => {
    const started = await start();

    const response = await started.inject({ method: 'GET', url: '/health' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok' });
  });

  // Fastify turns this limit of Node off. Without it, a photo that arrives a byte at a time would keep
  // its place for ever (ADR-0016).
  it('closes the connection of a request that takes more than two minutes to arrive', async () => {
    const started = await start();

    const { requestTimeout, headersTimeout } = started.getHttpServer();
    expect(requestTimeout).toBe(120_000);
    // Node ignores the limit of the whole request if the one of its headers is longer.
    expect(headersTimeout).toBeLessThan(requestTimeout);
  });

  it('lets the listed origins read the API', async () => {
    const started = await start();

    const response = await started.inject({
      method: 'GET',
      url: '/health',
      headers: { origin: WEB_ORIGIN },
    });

    expect(response.headers['access-control-allow-origin']).toBe(WEB_ORIGIN);
  });

  // The guard and the sign-up will take it from there (T6 and T7).
  it('gives the modules the identity provider of Firebase, and deletes its app when it closes', async () => {
    const started = await start();

    expect(started.get(IDENTITY_PROVIDER)).toBeInstanceOf(FirebaseIdentityProvider);
    expect(getApps()).toHaveLength(1);

    await started.close();
    app = undefined;

    expect(getApps()).toEqual([]);
  });

  // `listen` in `main.ts` runs `init` first: a project, credentials or a network that do not work stop
  // the API before it listens, so Cloud Run keeps the previous revision (ADR-0011).
  it('checks Identity Platform once when it starts, and does not start if that fails', async () => {
    const unavailable = new CodedError(CODES.IDENTITY_PROVIDER_UNAVAILABLE);
    const check = vi
      .spyOn(FirebaseIdentityProvider.prototype, 'checkConnection')
      .mockRejectedValue(unavailable);

    await expect(start()).rejects.toBe(unavailable);
    expect(check).toHaveBeenCalledOnce();
  });

  // M0 left this open (tramo 11): nothing noticed if `enableShutdownHooks()` went away. Without it,
  // SIGTERM would end the process with no shutdown hooks, so the pool would never close.
  it('closes the app, its database pool and its Firebase app on SIGTERM, then ends the process with it', async () => {
    const before = new Set(process.listeners('SIGTERM'));
    const started = await start();
    const destroy = vi.spyOn(started.get<Kysely<Database>>(DATABASE), 'destroy');
    expect(getApps()).toHaveLength(1);
    // NestJS sends the signal again once it has closed the app, to end the process as the signal
    // asked. Here it would end the test run.
    const kill = vi.spyOn(process, 'kill').mockImplementation(() => true);

    // The listener that the app added. Calling it is what the signal does, without sending one to
    // the process that runs the tests.
    const added = process.listeners('SIGTERM').filter((listener) => !before.has(listener));
    expect(added).toHaveLength(1);
    added[0]?.('SIGTERM');

    await vi.waitFor(() => {
      expect(kill).toHaveBeenCalledWith(process.pid, 'SIGTERM');
    });
    expect(destroy).toHaveBeenCalledOnce();
    expect(getApps()).toEqual([]);
    // Closed, it stops listening for signals.
    expect(process.listeners('SIGTERM')).toEqual([...before]);
    app = undefined;
  });

  // Found in T6, while proving that a request in flight ends before the Firebase app is deleted:
  // Fastify only closes the connections that are idle when it starts closing. A kept-alive one whose
  // request was in flight stayed open after its answer, for the 72 s of Fastify's keep-alive, so the
  // shutdown hooks would have waited past the 10 s that Cloud Run gives before it kills the process.
  it('answers a request in flight, closes its kept-alive connection, and only then closes the pool and the Firebase app', async () => {
    // Called when the use case has its answer.
    const answered = vi.fn();
    const execute = vi.spyOn(GetHealth.prototype, 'execute').mockImplementation(() => {
      const later = new Promise((resolve) =>
        setTimeout(() => {
          answered();
          resolve({ status: 'ok' });
        }, 300),
      );
      // The controller returns what the use case returns, and NestJS awaits it.
      return later as unknown as HealthResponse;
    });
    const started = await createApp(
      {
        databaseUrl: UNREACHABLE_DATABASE,
        identity: IDENTITY,
        photos: NO_PHOTO_STORAGE,
        cors: corsOptions(WEB_ORIGIN),
      },
      { logger: false },
    );
    app = started;
    // The real hooks, which close the pool and delete the app: the spies only record when they ran.
    const destroy = vi.spyOn(started.get<Kysely<Database>>(DATABASE), 'destroy');
    const shutdown = vi.spyOn(IdentityModule.prototype, 'onApplicationShutdown');
    await started.listen(0, '127.0.0.1');

    // `fetch` keeps its connection alive, as the front end of Cloud Run does.
    const response = fetch(`${await started.getUrl()}/health`);
    await vi.waitFor(() => {
      expect(execute).toHaveBeenCalledOnce();
    });
    const closing = started.close();
    app = undefined;

    const answer = await response;
    expect(answer.status).toBe(200);
    expect(answer.headers.get('connection')).toBe('close');
    await closing;
    // Vitest numbers every call of every mock in the order they happened.
    const answeredAt = answered.mock.invocationCallOrder[0] ?? Infinity;
    expect(destroy.mock.invocationCallOrder[0]).toBeGreaterThan(answeredAt);
    expect(shutdown.mock.invocationCallOrder[0]).toBeGreaterThan(answeredAt);
    expect(getApps()).toEqual([]);
  });

  // R4-SHUTDOWNGUARD, from the review of T5: whatever the order of the shutdown hooks, a Firebase app
  // that cannot be deleted does not leave the pool open.
  it('still closes its database pool when deleting its Firebase app fails', async () => {
    const started = await start();
    const destroy = vi.spyOn(started.get<Kysely<Database>>(DATABASE), 'destroy');
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    await Promise.all(getApps().map((firebaseApp) => deleteApp(firebaseApp)));

    await expect(started.close()).resolves.toBeUndefined();
    app = undefined;

    expect(destroy).toHaveBeenCalledOnce();
  });
});
