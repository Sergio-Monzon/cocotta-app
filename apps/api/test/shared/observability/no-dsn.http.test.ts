import { subscribe, unsubscribe } from 'node:diagnostics_channel';

import { Controller, Get } from '@nestjs/common';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { flush, getClient, isInitialized } from '@sentry/nestjs';
import { afterEach, describe, expect, it } from 'vitest';

import { AppModule } from '../../../src/app.module.js';
import { startSentry } from '../../../src/shared/observability/start-sentry.js';

@Controller('test')
class FailingController {
  @Get('crash')
  crash(): never {
    throw new Error('The recipe could not be saved');
  }
}

// Node announces every outgoing request on these channels: `http.request` and `fetch`.
const OUTGOING = ['http.client.request.start', 'undici:request:create'];

// Its own file, because a Vitest file runs in its own process: Sentry was never started here.
describe('Sentry in the API, without a DSN', () => {
  let app: NestFastifyApplication | undefined;

  afterEach(async () => {
    await app?.close();
  });

  it('never starts, and no request leaves the process when an error happens', async () => {
    const requests: string[] = [];
    const record = (_message: unknown, name: string | symbol) => requests.push(String(name));
    for (const channel of OUTGOING) subscribe(channel, record);

    try {
      // The other settings are there, as in a `.env` copied with the DSN left empty.
      const started = startSentry({
        SENTRY_DSN: '',
        SENTRY_ENVIRONMENT: 'production',
        SENTRY_RELEASE: 'cocotta-api@test',
        SENTRY_SAMPLE_RATE: '1',
      });

      const moduleRef = await Test.createTestingModule({
        imports: [AppModule],
        controllers: [FailingController],
      }).compile();
      app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
        logger: false,
      });
      await app.init();
      await app.getHttpAdapter().getInstance().ready();
      // `inject` makes no request of its own, so any request seen here would be Sentry's.
      const response = await app.inject({ method: 'GET', url: '/test/crash' });
      await flush(1000);

      expect(started).toBe(false);
      expect(response.statusCode).toBe(500);
      expect(isInitialized()).toBe(false);
      expect(getClient()).toBeUndefined();
      expect(requests).toEqual([]);
    } finally {
      for (const channel of OUTGOING) unsubscribe(channel, record);
    }
  });
});
