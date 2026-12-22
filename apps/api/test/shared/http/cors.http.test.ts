import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterEach, describe, expect, it } from 'vitest';

import { corsOptions } from '../../../src/shared/http/cors.js';
import { ProbeController } from '../../support/probe.controller.js';
import { testingAppModule } from '../../support/testing-app.js';

const WEB_ORIGIN = 'https://web.cocotta.test';
const OTHER_ORIGIN = 'https://other.cocotta.test';

// The headers that only a credentialed or a wider CORS would send (ADR-0002, amendment of M2).
const NEVER_SENT = ['access-control-allow-credentials', 'access-control-max-age'];

// Over a real socket: CORS is about the headers that really leave the server, and `inject` would
// skip part of that path. `fetch` in Node lets a test set `Origin`, which a browser never would.
describe('CORS on a real HTTP server', () => {
  let app: NestFastifyApplication | undefined;

  async function start(allowedOrigins: string | undefined): Promise<string> {
    const moduleRef = await testingAppModule({ controllers: [ProbeController] }).compile();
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

  /** The question that a browser asks before sending `method` with `headers` from `origin`. */
  function preflight(url: string, origin: string, method: string, headers?: string) {
    return fetch(`${url}/probe/verified`, {
      method: 'OPTIONS',
      headers: {
        origin,
        'access-control-request-method': method,
        ...(headers === undefined ? {} : { 'access-control-request-headers': headers }),
      },
    });
  }

  it('lets a listed origin read the real response', async () => {
    const url = await start(WEB_ORIGIN);

    const response = await fetch(`${url}/health`, { headers: { origin: WEB_ORIGIN } });

    expect(response.status).toBe(200);
    expect(response.headers.get('access-control-allow-origin')).toBe(WEB_ORIGIN);
    // A cache in between must not hand this answer to another origin.
    expect(response.headers.get('vary')).toContain('Origin');
    for (const header of NEVER_SENT) expect(response.headers.get(header)).toBeNull();
    // Only when to try again after a 429, so that the web can say at what time (ADR-0017).
    expect(response.headers.get('access-control-expose-headers')).toBe('Retry-After');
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

  // Every request with a session carries `Authorization`, and every body is JSON, so the browser
  // asks first for both (ADR-0002, amendment of M2).
  it.each(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])(
    'lets a listed origin send %s with Authorization and Content-Type',
    async (method) => {
      const url = await start(WEB_ORIGIN);

      const answer = await preflight(url, WEB_ORIGIN, method, 'authorization, content-type');

      expect(answer.status).toBe(204);
      expect(answer.headers.get('access-control-allow-origin')).toBe(WEB_ORIGIN);
      expect(answer.headers.get('access-control-allow-methods')).toBe(
        'GET, HEAD, POST, PUT, PATCH, DELETE',
      );
      expect(answer.headers.get('access-control-allow-headers')).toBe(
        'Authorization, Content-Type',
      );
      for (const header of NEVER_SENT) expect(answer.headers.get(header)).toBeNull();
    },
  );

  // `@fastify/cors` names its fixed lists of methods and headers to any origin, which tells nothing
  // that the code does not, but only a listed origin gets `Access-Control-Allow-Origin`, without
  // which the browser refuses the request.
  it('answers a preflight only for a listed origin', async () => {
    const url = await start(WEB_ORIGIN);

    const denied = await preflight(url, OTHER_ORIGIN, 'POST', 'authorization, content-type');

    expect(denied.headers.get('access-control-allow-origin')).toBeNull();
    for (const header of NEVER_SENT) expect(denied.headers.get(header)).toBeNull();
  });

  // The answer names only what the API allows, so the browser refuses what it does not name: the
  // list is written whole, and is never the one that the request asked for.
  it('names neither another header nor another method, whatever the browser asks for', async () => {
    const url = await start(WEB_ORIGIN);

    const otherHeader = await preflight(url, WEB_ORIGIN, 'POST', 'authorization, x-other');
    const otherMethod = await preflight(url, WEB_ORIGIN, 'PROPFIND');

    expect(otherHeader.headers.get('access-control-allow-headers')).toBe(
      'Authorization, Content-Type',
    );
    expect(otherMethod.headers.get('access-control-allow-methods')).not.toContain('PROPFIND');
  });

  // The web reads the code of the refusal to know what to show (ADR-0011).
  it('lets a listed origin read the answer of the guard', async () => {
    const url = await start(WEB_ORIGIN);

    const response = await fetch(`${url}/probe/verified`, { headers: { origin: WEB_ORIGIN } });

    expect(response.status).toBe(401);
    expect(response.headers.get('access-control-allow-origin')).toBe(WEB_ORIGIN);
    expect(response.headers.get('access-control-allow-credentials')).toBeNull();
    expect(await response.json()).toEqual({ statusCode: 401, code: 'AUTHORIZATION_MISSING' });
  });
});
