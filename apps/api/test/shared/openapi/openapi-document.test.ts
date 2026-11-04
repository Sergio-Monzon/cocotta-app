import { healthResponseSchema } from '@cocotta/contracts';
import { Module } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { AppModule } from '../../../src/app.module.js';
import {
  createOpenApiDocument,
  renderOpenApiDocument,
} from '../../../src/shared/openapi/openapi-document.js';

describe('createOpenApiDocument', () => {
  it('describes GET /health with the schema from the contract', async () => {
    const document = await createOpenApiDocument(AppModule);

    const contract = healthResponseSchema['~standard'].jsonSchema.output({
      target: 'openapi-3.0',
    });
    expect(document.paths['/health']?.get?.responses['200']).toMatchObject({
      content: { 'application/json': { schema: contract } },
    });
  });

  it('gives the same bytes every time, so the committed file only changes with the API', async () => {
    const first = renderOpenApiDocument(await createOpenApiDocument(AppModule));
    const second = renderOpenApiDocument(await createOpenApiDocument(AppModule));

    expect(second).toBe(first);
  });

  it('runs no provider, so it needs no server, database or secret', async () => {
    const connectToDatabase = vi.fn();

    @Module({ providers: [{ provide: 'DATABASE', useFactory: connectToDatabase }] })
    class ModuleThatConnects {}

    await createOpenApiDocument(ModuleThatConnects);

    expect(connectToDatabase).not.toHaveBeenCalled();
  });
});
