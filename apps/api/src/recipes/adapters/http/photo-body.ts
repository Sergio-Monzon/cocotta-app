import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Readable } from 'node:stream';

import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';

type FastifyServer = ReturnType<
  ReturnType<NestFastifyApplication['getHttpAdapter']>['getInstance']
>;

/** The one route that takes a file, as Fastify writes it. */
const PHOTO_ROUTE = '/recipes/:id/photo';

/** What the web sends, and what another client could: the content decides the format, not this. */
const PHOTO_TYPES = ['application/octet-stream', /^image\//] as const;

/**
 * Lets a photo through without reading it. Fastify would otherwise read the whole body before the
 * guard runs, so anyone without a session could fill the memory of the instance.
 *
 * Fastify knows the types of a body for the whole server, so every other route refuses a file here.
 */
export function acceptPhotoBodies(server: FastifyServer): void {
  for (const type of PHOTO_TYPES) {
    server.addContentTypeParser(type, (request, payload, done) => {
      if (request.routeOptions.url === PHOTO_ROUTE) done(null, payload);
      else done(new CodedError(CODES.CONTENT_TYPE_UNSUPPORTED));
    });
  }
}

/** The bytes of the photo, as they arrive. A body of any other type is not one. */
export function photoUpload(body: unknown): AsyncIterable<Uint8Array> {
  if (!(body instanceof Readable)) throw new CodedError(CODES.PHOTO_FORMAT_UNSUPPORTED);
  return bytesOf(body);
}

/**
 * Whoever reads this can stop halfway, as with a photo that is too large. The answer still has to go
 * through the same connection, so it is not closed, and what is left on its way is thrown away as it
 * arrives: otherwise the next request over that connection would wait for ever.
 */
async function* bytesOf(body: Readable): AsyncGenerator<Uint8Array> {
  try {
    yield* body.iterator({ destroyOnReturn: false }) as AsyncIterableIterator<Uint8Array>;
  } catch {
    // Whoever sent it closed the page, lost the network or took too long (`REQUEST_TIMEOUT`).
    throw new CodedError(CODES.PHOTO_UPLOAD_INCOMPLETE);
  } finally {
    body.resume();
  }
}
