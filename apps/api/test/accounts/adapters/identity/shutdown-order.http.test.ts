import { request } from 'node:http';

import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { getApps } from 'firebase-admin/app';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FirebaseIdentityProvider } from '../../../../src/accounts/adapters/identity/firebase-identity-provider.js';
import { IdentityModule } from '../../../../src/accounts/adapters/identity/identity.module.js';
import { KyselyAccountRepository } from '../../../../src/accounts/adapters/persistence/kysely-account-repository.js';
import { AppModule } from '../../../../src/app.module.js';
import { identityOf } from '../../../support/fakes.js';
import { ProbeController } from '../../../support/probe.controller.js';
import { NO_PHOTO_STORAGE } from '../../../support/photo-fakes.js';

// Nothing listens on port 1, and nothing here reaches the database: the lookup is replaced below.
const UNREACHABLE_DATABASE = 'postgres://user:password@127.0.0.1:1/unused';
const ACCOUNT = '6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';
// Long enough for a shutdown that did not wait to delete the app while the request is still inside
// the provider, and short enough for a test.
const PROVIDER_DELAY_MS = 300;

/**
 * A GET that asks the server to close the connection after its answer (`agent: false`), so that
 * this test is only about the order of the shutdown. A kept-alive connection is the test of
 * `createApp`, which closes it.
 */
function getOnce(url: string, headers: Record<string, string>): Promise<number> {
  return new Promise((resolve, reject) => {
    request(url, { agent: false, headers }, (response) => {
      response.resume();
      response.on('end', () => {
        resolve(response.statusCode ?? 0);
      });
    })
      .on('error', reject)
      .end();
  });
}

// R3-shutdown-ordering-unproven, from the review of T5: on SIGTERM, a request that is using the
// identity provider has to finish before its Firebase app is deleted. `createApp` turns SIGTERM into
// `app.close()`, which is what this calls. Its own real socket, as in production: closing the HTTP
// server is what has to wait for the request.
describe('Shutting down with a request in flight', () => {
  let app: NestFastifyApplication | undefined;

  afterEach(async () => {
    vi.restoreAllMocks();
    await app?.close();
    app = undefined;
  });

  it('deletes the Firebase app only after the request that is using the provider has finished', async () => {
    vi.spyOn(FirebaseIdentityProvider.prototype, 'checkConnection').mockResolvedValue();
    // Called when the provider has answered the request, with how many Firebase apps exist then.
    const verified = vi.fn();
    const verify = vi
      .spyOn(FirebaseIdentityProvider.prototype, 'verifyIdToken')
      .mockImplementation(async () => {
        await new Promise((resolve) => setTimeout(resolve, PROVIDER_DELAY_MS));
        verified(getApps().length);
        return identityOf(ACCOUNT, true);
      });
    vi.spyOn(KyselyAccountRepository.prototype, 'exists').mockResolvedValue(true);
    // The real hook, which deletes the app: the spy only records when it ran.
    const shutdown = vi.spyOn(IdentityModule.prototype, 'onApplicationShutdown');

    const moduleRef = await Test.createTestingModule({
      imports: [
        AppModule.forRoot({
          databaseUrl: UNREACHABLE_DATABASE,
          identity: { projectId: 'demo-cocotta' },
          photos: NO_PHOTO_STORAGE,
        }),
      ],
      controllers: [ProbeController],
    }).compile();
    const started = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: false,
    });
    app = started;
    await started.listen(0, '127.0.0.1');
    const url = await started.getUrl();

    const status = getOnce(`${url}/probe/verified`, { authorization: 'Bearer in-flight' });
    await vi.waitFor(() => {
      expect(verify).toHaveBeenCalledOnce();
    });
    const closing = started.close();
    app = undefined;

    expect(await status).toBe(200);
    await closing;
    // The app was still there while the request was using it.
    expect(verified).toHaveBeenCalledExactlyOnceWith(1);
    expect(shutdown).toHaveBeenCalledOnce();
    // Vitest numbers every call of every mock in the order they happened.
    expect(shutdown.mock.invocationCallOrder[0]).toBeGreaterThan(
      verified.mock.invocationCallOrder[0] ?? Infinity,
    );
    expect(getApps()).toEqual([]);
  });
});
