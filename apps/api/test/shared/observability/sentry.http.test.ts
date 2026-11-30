import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Post,
  Query,
  ServiceUnavailableException,
} from '@nestjs/common';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { close, flush } from '@sentry/nestjs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { GetHealth } from '../../../src/health/application/use-cases/get-health.js';
import { Public } from '../../../src/shared/auth/access.js';
import { CodedError } from '../../../src/shared/errors/coded-error.js';
import { startSentry } from '../../../src/shared/observability/start-sentry.js';
import { testingAppModule } from '../../support/testing-app.js';
import { startFakeSentry, type FakeSentry } from './fake-sentry.js';

// Two of these errors put what the request carries in their text, the mistake that D-SENTRY guards
// against (ADR-0006). The text is built at run time, so the source lines that the SDK sends around
// each frame never hold it: only the text of the error could carry it to Sentry. All of its routes
// are public, so that the guard lets them through: these tests are about errors, not sessions.
@Public()
@Controller('test')
class FailingController {
  @Post('crash')
  crash(@Body() body: { diet?: string }): never {
    throw new Error(`No recipe fits a ${String(body.diet)} diet`);
  }

  @Get('coded')
  coded(@Query('allergen') allergen: string): never {
    throw new CodedError('RECIPE_NOT_SAVED', { cause: new Error(`Could not save ${allergen}`) });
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

    const moduleRef = await testingAppModule({ controllers: [FailingController] })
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

  /** Each exception of the event: the errors linked as a cause first, the captured error last. */
  function exceptionsOf(event: Record<string, unknown> | undefined): Record<string, unknown>[] {
    return (event?.exception as { values: Record<string, unknown>[] }).values;
  }

  it('reports an unhandled error once, without its text, the body, query string, cookies, headers or IP', async () => {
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
      exception: { values: [{ type: 'Error', mechanism: { handled: false } }] },
    });
    // Its text took the diet from the body, so it never leaves (D-SENTRY). The source line around
    // the frame still does: it is code, and it holds `body.diet`, not the diet.
    expect(exceptionsOf(event)[0]).not.toHaveProperty('value');
    expect(sentry.envelopes.join('\n')).not.toContain('a celiac diet');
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
    expect(exceptionsOf(events[0]).at(-1)).toMatchObject({ type: 'Error' });
    for (const exception of exceptionsOf(events[0])) expect(exception).not.toHaveProperty('value');
    expect(sentry.envelopes.join('\n')).not.toContain('celiac');
  });

  it('reports the code of a coded error, and not the text of the error that caused it', async () => {
    const events = await eventsAfter(fetch(`${url}/test/coded?allergen=gluten`));

    expect(events).toHaveLength(1);
    expect(exceptionsOf(events[0])).toMatchObject([
      { type: 'Error', mechanism: { source: 'cause' } },
      { type: 'CodedError', value: 'RECIPE_NOT_SAVED', mechanism: { handled: false } },
    ]);
    expect(exceptionsOf(events[0])[0]).not.toHaveProperty('value');
    expect(sentry.envelopes.join('\n')).not.toContain('gluten');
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
