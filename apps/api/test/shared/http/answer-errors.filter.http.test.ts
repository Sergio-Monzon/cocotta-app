import type { ServerResponse } from 'node:http';

import { Controller, Get, Res } from '@nestjs/common';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterEach, describe, expect, it } from 'vitest';

import { Public } from '../../../src/shared/auth/access.js';
import { CodedError } from '../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../src/shared/errors/codes.js';
import { testingAppModule } from '../../support/testing-app.js';

@Controller('test')
class HalfAnsweredController {
  // A route that writes its answer itself and fails halfway, as a stream could.
  @Public()
  @Get('half-answered')
  halfAnswered(@Res() reply: { raw: ServerResponse }): never {
    reply.raw.writeHead(200, { 'content-type': 'text/plain' });
    reply.raw.write('the first part');
    throw new CodedError(CODES.IDENTITY_PROVIDER_UNAVAILABLE);
  }
}

describe('AnswerErrorsFilter', () => {
  let app: NestFastifyApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  // Its status is already on its way, so the filter cannot send another: it ends the answer, as
  // NestJS does, rather than leave the request open.
  it('ends an answer that had already started, when its route fails with a coded error', async () => {
    const moduleRef = await testingAppModule({ controllers: [HalfAnsweredController] }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: false,
    });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();

    const response = await app.inject({ method: 'GET', url: '/test/half-answered' });

    expect(response.statusCode).toBe(200);
    expect(response.body).toBe('the first part');
  });
});
