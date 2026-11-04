import { join } from 'node:path';

import type { Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';

/** The committed document. T5 generates the web client from it. */
export const OPENAPI_FILE = join(import.meta.dirname, '../../../openapi.json');

export async function createOpenApiDocument(rootModule: Type<unknown>): Promise<OpenAPIObject> {
  // `preview` reads the routes from the decorators without running any provider, so generating
  // the document needs no server, no database and no secret.
  const app = await NestFactory.create(rootModule, new FastifyAdapter(), {
    preview: true,
    logger: false,
    abortOnError: false,
  });

  try {
    // No `servers`, no dates, nothing from the environment: the same code gives the same bytes.
    const config = new DocumentBuilder().setTitle('Cocotta API').setVersion('0.0.0').build();
    return SwaggerModule.createDocument(app, config);
  } finally {
    await app.close();
  }
}

export function renderOpenApiDocument(document: OpenAPIObject): string {
  return `${JSON.stringify(document, null, 2)}\n`;
}
