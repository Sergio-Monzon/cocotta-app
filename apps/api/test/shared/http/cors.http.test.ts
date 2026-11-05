import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { afterEach, describe, expect, it } from 'vitest';

import { AppModule } from '../../../src/app.module.js';
import { corsOptions } from '../../../src/shared/http/cors.js';

const WEB_ORIGIN = 'https://web.cocotta.test';
const OTHER_ORIGIN = 'https://other.cocotta.test';

// Over a real socket: CORS is about the headers that really leave the server, and `inject` would
// skip part of that path. `fetch` in Node lets a test set `Origin`, which a browser never would.
describe('CORS on a real HTTP server', () => {
  let app: NestFastifyApplication | undefined;

  async function start(allowedOrigins: string | undefined): Promise<string> {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: false,
    });
    app.enableCors(corsOptions(allowedOrigins));
    await app.listen(0, '127.0.0.1');
    return app.getUrl();
  }

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('lets a listed origin read the real response', async () => {
    const url = await start(WEB_ORIGIN);

    const response = await fetch(`${url}/health`, { headers: { origin: WEB_ORIGIN } });

    expect(response.status).toBe(200);
    expect(response.headers.get('access-control-allow-origin')).toBe(WEB_ORIGIN);
    // A cache in between must not hand this answer to another origin.
    expect(response.headers.get('vary')).toContain('Origin');
    expect(await response.json()).toEqual({ status: 'ok' });
  });

  it('sends no CORS header to an origin outside the list', async () => {
    const url = await start(WEB_ORIGIN);

    const response = await fetch(`${url}/health`, { headers: { origin: OTHER_ORIGIN } });

    expect(response.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('denies every origin when the variable is not set', async () => {
    const url = await start(undefined);

    const response = await fetch(`${url}/health`, { headers: { origin: WEB_ORIGIN } });

    expect(response.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('answers a preflight only for a listed origin, and only for the methods in use', async () => {
    const url = await start(WEB_ORIGIN);
    const preflight = (origin: string) =>
      fetch(`${url}/health`, {
        method: 'OPTIONS',
        headers: { origin, 'access-control-request-method': 'GET' },
      });

    const allowed = await preflight(WEB_ORIGIN);
    const denied = await preflight(OTHER_ORIGIN);

    expect(allowed.headers.get('access-control-allow-origin')).toBe(WEB_ORIGIN);
    expect(allowed.headers.get('access-control-allow-methods')).toBe('GET, HEAD');
    expect(denied.headers.get('access-control-allow-origin')).toBeNull();
  });
});
