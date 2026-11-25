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
  // Only the app that the running test created, if it got that far.
  let app: NestFastifyApplication | undefined;

  async function start(moduleRef: TestingModule): Promise<NestFastifyApplication> {
    const created = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: false,
    });
    // Kept before `init`, so that an app that fails to start is still closed.
    app = created;
    await created.init();
    await created.getHttpAdapter().getInstance().ready();
    return created;
  }

  // A test that fails before `start` has no app to close, and the app of the test before it is
  // already closed: closing it again, or closing nothing, would hide the real failure.
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('answers 200 with a JSON body that matches the contract', async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    const server = await start(moduleRef);

    const response = await server.inject({ method: 'GET', url: '/health' });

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
    const server = await start(moduleRef);

    const response = await server.inject({ method: 'GET', url: '/health' });

    // Without this, a controller that never got its dependency would also answer 500.
    expect(execute).toHaveBeenCalledOnce();
    expect(response.statusCode).toBe(500);
    expect(response.body).not.toContain('down');
  });
});
