import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Post,
  ServiceUnavailableException,
} from '@nestjs/common';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { close, flush } from '@sentry/nestjs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { AppModule } from '../../../src/app.module.js';
import { GetHealth } from '../../../src/health/application/use-cases/get-health.js';
import { startSentry } from '../../../src/shared/observability/start-sentry.js';
import { startFakeSentry, type FakeSentry } from './fake-sentry.js';

@Controller('test')
class FailingController {
  @Post('crash')
  crash(): never {
    throw new Error('The recipe could not be saved');
  }

  @Get('unavailable')
  unavailable(): never {
    throw new ServiceUnavailableException();
  }

  @Get('missing')
  missing(): never {
    throw new NotFoundException();
  }

  @Post('invalid')
  invalid(): never {
    throw new BadRequestException();
  }

  // The shape of the `http-errors` library, which NestJS answers with its own status.
  @Get('too-large')
  tooLarge(): never {
    throw Object.assign(new Error('Too large'), { status: 413, statusCode: 413, expose: true });
  }
}

// What a request about a person's health could carry. None of it may reach Sentry (rule 21).
const BODY = JSON.stringify({ allergens: ['gluten'], diet: 'celiac' });
const PERSONAL = ['gluten', 'celiac', 'cocotta-secret', '203.0.113.7', 'Bearer'];

// Over a real socket, as in production: Sentry follows each request from the HTTP server, and
// `inject` would skip that path. The DSN points at a local fake, so nothing leaves the machine.
describe('Sentry in the API, with a DSN', () => {
  let sentry: FakeSentry;
  let app: NestFastifyApplication;
  let url: string;

  beforeAll(async () => {
    sentry = await startFakeSentry();
    const started = startSentry({
      SENTRY_DSN: sentry.dsn,
      SENTRY_ENVIRONMENT: 'test',
      SENTRY_RELEASE: 'cocotta-api@test',
      SENTRY_SAMPLE_RATE: '1',
    });
    expect(started).toBe(true);

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [FailingController],
    })
      .overrideProvider(GetHealth)
      .useValue({ execute: () => ({ status: 'celiac' }) })
      .compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: false,
    });
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
  });

  afterAll(async () => {
    await app.close();
    await close();
    await sentry.close();
  });

  beforeEach(() => {
    sentry.envelopes.length = 0;
  });

  async function eventsAfter(request: Promise<Response>): Promise<Record<string, unknown>[]> {
    await request;
    await flush(5000);
    return sentry.events();
  }

  it('reports an unhandled error once, without the body, query string, cookies, headers or IP', async () => {
    const response = await fetch(`${url}/test/crash?allergen=gluten`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: 'session=cocotta-secret',
        authorization: 'Bearer cocotta-secret',
        'x-forwarded-for': '203.0.113.7',
      },
      body: BODY,
    });
    expect(response.status).toBe(500);
    await flush(5000);

    const events = sentry.events();
    expect(events).toHaveLength(1);
    const [event] = events;
    expect(event).toMatchObject({
      environment: 'test',
      release: 'cocotta-api@test',
      sdk: { settings: { infer_ip: 'never' } },
      exception: {
        values: [
          {
            type: 'Error',
            value: 'The recipe could not be saved',
            mechanism: { handled: false },
          },
        ],
      },
    });
    for (const key of ['request', 'user', 'server_name', 'contexts', 'tags', 'extra']) {
      expect(event).not.toHaveProperty(key);
    }
    // The whole envelope, headers included, as it arrived.
    for (const value of PERSONAL) expect(sentry.envelopes.join('\n')).not.toContain(value);
    // Only the error: no session, no span, no transaction and no count of discarded events.
    expect(sentry.itemTypes()).toEqual(['event']);
  });

  it('reports an HTTP exception that answers 5xx', async () => {
    const events = await eventsAfter(fetch(`${url}/test/unavailable`));

    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      exception: { values: [{ type: 'ServiceUnavailableException' }] },
    });
  });

  it('reports a response that does not match its contract, without the response', async () => {
    // The use case below answers outside the contract, so the serializer throws and the API
    // answers 500. The value that broke it stays out of the report.
    const events = await eventsAfter(fetch(`${url}/health`));

    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      exception: { values: [{ value: expect.stringContaining('Serialization failed') as string }] },
    });
    expect(sentry.envelopes.join('\n')).not.toContain('celiac');
  });

  it('does not report a body that is not JSON, which Fastify answers with a 400', async () => {
    const request = fetch(`${url}/test/crash`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"allergens": [gluten',
    });
    expect((await request).status).toBe(400);

    expect(await eventsAfter(request)).toEqual([]);
  });

  it.each([
    ['a route that does not exist', '/nowhere', 'GET'],
    ['a NotFoundException', '/test/missing', 'GET'],
    ['a BadRequestException', '/test/invalid', 'POST'],
    ['an error of `http-errors` with a 4xx', '/test/too-large', 'GET'],
  ])('does not report %s, which is an expected answer', async (_name, path, method) => {
    const request = fetch(`${url}${path}`, { method });
    expect((await request).status).toBeLessThan(500);

    expect(await eventsAfter(request)).toEqual([]);
  });
});
