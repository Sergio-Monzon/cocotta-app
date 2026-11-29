import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { getApps } from 'firebase-admin/app';
import type { Kysely } from 'kysely';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FirebaseIdentityProvider } from '../src/accounts/adapters/identity/firebase-identity-provider.js';
import { IDENTITY_PROVIDER } from '../src/accounts/application/ports/identity-provider.js';
import { createApp } from '../src/create-app.js';
import type { Database } from '../src/shared/database/database.js';
import { DATABASE } from '../src/shared/database/database.module.js';
import { corsOptions } from '../src/shared/http/cors.js';

// Nothing listens on port 1: a request that needed the database would fail.
const UNREACHABLE_DATABASE = 'postgres://user:password@127.0.0.1:1/unused';
const WEB_ORIGIN = 'https://web.cocotta.test';
// The Firebase app connects to nothing until it is used, and `/health` does not use it.
const IDENTITY = { projectId: 'demo-cocotta' };

// `createApp` is what `main.ts` runs, before it listens. These tests build the same app, so that
// removing one of its steps fails here, and `main.ts` is left with reading the environment.
describe('createApp', () => {
  let app: NestFastifyApplication | undefined;

  async function start(): Promise<NestFastifyApplication> {
    app = await createApp(
      { databaseUrl: UNREACHABLE_DATABASE, identity: IDENTITY, cors: corsOptions(WEB_ORIGIN) },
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

  // The pool connects on the first query, and `/health` sends none: the API starts, and says it is
  // up, while Neon is still waking up or before the database answers at all.
  it('starts and answers /health without reaching the database', async () => {
    const started = await start();

    const response = await started.inject({ method: 'GET', url: '/health' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok' });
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
});
