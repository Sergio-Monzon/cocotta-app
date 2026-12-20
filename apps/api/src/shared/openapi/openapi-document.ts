import { join } from 'node:path';

import type { DynamicModule, Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';

import { AppModule } from '../../app.module.js';
import { AUTHORIZATION_MATRIX, type AuthorizationEntry } from '../auth/authorization-matrix.js';
import { withAuthorization } from './authorization.js';

/** The committed document. T5 generates the web client from it. */
export const OPENAPI_FILE = join(import.meta.dirname, '../../../openapi.json');

/**
 * The API as it runs, for its document. Its routes need the pool and the Firebase app of `forRoot`,
 * and even `preview` looks for them, but creates neither: nothing ever reads these settings, which
 * only fill the types, and no URL or project of a real environment is needed to write the document.
 */
export function documentedApi(): DynamicModule {
  return AppModule.forRoot({
    databaseUrl: 'postgres://preview.invalid/unused',
    identity: { projectId: 'demo-preview' },
    photos: {
      endpoint: 'https://preview.invalid',
      publicEndpoint: 'https://preview.invalid',
      bucket: 'unused',
      region: 'unused',
      accessKeyId: 'unused',
      secretKey: 'unused',
    },
  });
}

/**
 * The document of every route of `rootModule`, with what each one asks for from `matrix`, which is
 * the authorization matrix of the API unless a test gives its own.
 */
export async function createOpenApiDocument(
  rootModule: Type<unknown> | DynamicModule,
  matrix: readonly AuthorizationEntry[] = AUTHORIZATION_MATRIX,
): Promise<OpenAPIObject> {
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
    return withAuthorization(SwaggerModule.createDocument(app, config), matrix);
  } finally {
    await app.close();
  }
}

export function renderOpenApiDocument(document: OpenAPIObject): string {
  return `${JSON.stringify(document, null, 2)}\n`;
}
