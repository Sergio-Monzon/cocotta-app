import { healthResponseSchema } from '@cocotta/contracts';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test, type TestingModule } from '@nestjs/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppModule } from '../../src/app.module.js';
import { GetHealth } from '../../src/health/application/use-cases/get-health.js';

// These tests go through the real Fastify adapter with `inject`, which sends a request through the
// whole HTTP stack without opening a port. They use the real module, so they also fail if NestJS
// cannot resolve a dependency.
describe('GET /health', () => {
  let app: NestFastifyApplication;

  async function start(moduleRef: TestingModule): Promise<NestFastifyApplication> {
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: false,
    });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    return app;
  }

  afterEach(async () => {
    await app.close();
  });

  it('answers 200 with a JSON body that matches the contract', async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    await start(moduleRef);

    const response = await app.inject({ method: 'GET', url: '/health' });

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    const body: unknown = response.json();
    expect(healthResponseSchema.safeParse(body).success).toBe(true);
    expect(body).toEqual({ status: 'ok' });
  });

  it('answers 500 rather than send a body outside the contract', async () => {
    const execute = vi.fn(() => ({ status: 'down' }));
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(GetHealth)
      .useValue({ execute })
      .compile();
    await start(moduleRef);

    const response = await app.inject({ method: 'GET', url: '/health' });

    // Without this, a controller that never got its dependency would also answer 500.
    expect(execute).toHaveBeenCalledOnce();
    expect(response.statusCode).toBe(500);
    expect(response.body).not.toContain('down');
  });
});
