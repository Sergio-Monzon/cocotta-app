import type { NestApplicationOptions } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';

import type { IdentitySettings } from './accounts/adapters/identity/identity-settings.js';
import { AppModule } from './app.module.js';
import type { PhotoStorageSettings } from './recipes/adapters/storage/photo-storage-settings.js';
import { CODES } from './shared/errors/codes.js';
import type { corsOptions } from './shared/http/cors.js';
import {
  clientAddressOf,
  PER_ADDRESS_PER_MINUTE,
  RequestLimiter,
  RETRY_AFTER_SECONDS,
} from './shared/http/request-limiter.js';

/** What `main.ts` reads from the environment and checks before the app exists. */
export interface ApiSettings {
  databaseUrl: string;
  identity: IdentitySettings;
  photos: PhotoStorageSettings;
  cors: ReturnType<typeof corsOptions>;
}

/**
 * The time for a whole request to arrive, which Fastify leaves without limit: a photo of 10 MB with a
 * bad connection, at some 0.7 Mbps. After it, Node closes the connection. Otherwise anyone could keep
 * a place among the uploads for ever, a byte at a time (ADR-0016).
 */
const REQUEST_TIMEOUT = 2 * 60 * 1000;

/**
 * The API that `main.ts` runs, ready to listen. It lives here, and not in `main.ts`, so that its
 * tests build the same app: each step below fails a test if it goes away. The tests also pass
 * `options`, to keep the logs of NestJS quiet.
 */
export async function createApp(
  { databaseUrl, identity, photos, cors }: ApiSettings,
  options: NestApplicationOptions = {},
): Promise<NestFastifyApplication> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule.forRoot({ databaseUrl, identity, photos }),
    new FastifyAdapter({ requestTimeout: REQUEST_TIMEOUT }),
    options,
  );

  app.enableCors(cors);
  limitEachAddress(app, new RequestLimiter(PER_ADDRESS_PER_MINUTE));

  // Cloud Run and Docker stop a container with SIGTERM, and kill it if it is still running 10
  // seconds later. With this, the signal closes the server and runs the shutdown hooks of NestJS,
  // which close the database pool and the Firebase app, before the process ends. Without it, Node
  // ends at once, or, as the first process of a container, ignores the signal until it is killed.
  app.enableShutdownHooks();
  closeKeptAliveConnectionsOnShutdown(app);

  return app;
}

/**
 * Refuses the requests of an address that sends more in a minute than it may (D-RATELIMIT, ADR-0017),
 * before anything else reads them, also those with no session. After CORS, so that the web can read
 * the refusal. `/health` is never refused: Google asks it to know whether the API is up.
 */
export function limitEachAddress(app: NestFastifyApplication, limiter: RequestLimiter): void {
  app
    .getHttpAdapter()
    .getInstance()
    .addHook('onRequest', (request, reply, done) => {
      const source = clientAddressOf(
        request.headers['x-forwarded-for'],
        request.socket.remoteAddress,
      );
      if (request.url === '/health' || limiter.take(source)) {
        done();
        return;
      }
      void reply
        .code(429)
        .header('retry-after', String(RETRY_AFTER_SECONDS))
        .send({ statusCode: 429, code: CODES.REQUESTS_TOO_FAST });
    });
}

/**
 * Closing the server waits for every connection to end, and Fastify only closes those that are idle
 * when it starts closing. A kept-alive connection whose request was still in flight would stay open
 * after its answer, for the 72 s of Fastify's keep-alive, and the shutdown hooks would wait past the
 * 10 s that Cloud Run gives. So, while the API shuts down, each answer asks the client to close its
 * connection, as Fastify already does for a request that arrives then. Found in M2 (T6).
 */
function closeKeptAliveConnectionsOnShutdown(app: NestFastifyApplication): void {
  const server = app.getHttpAdapter().getInstance();
  let shuttingDown = false;
  server.addHook('preClose', (done) => {
    shuttingDown = true;
    done();
  });
  server.addHook('onSend', (_request, reply, payload, done) => {
    if (shuttingDown) reply.header('connection', 'close');
    done(null, payload);
  });
}
