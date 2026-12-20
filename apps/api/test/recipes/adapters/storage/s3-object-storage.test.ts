import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterEach, describe, expect, it } from 'vitest';

import { S3ObjectStorage } from '../../../../src/recipes/adapters/storage/s3-object-storage.js';
import { CodedError } from '../../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../../src/shared/errors/codes.js';
import { NO_PHOTO_STORAGE } from '../../../support/photo-fakes.js';

// The rest is proved against a real storage, in `test/integration/recipes/recipe-photos.test.ts`.
describe('S3ObjectStorage', () => {
  const servers: Server[] = [];

  async function listen(status: number, location?: string) {
    const requests: string[] = [];
    const server = createServer((incoming, answer) => {
      requests.push(incoming.method ?? '');
      incoming.resume();
      answer.writeHead(status, location === undefined ? {} : { location }).end();
    });
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    return { requests, url: `http://127.0.0.1:${String((server.address() as AddressInfo).port)}` };
  }

  afterEach(() => {
    for (const server of servers.splice(0)) server.close();
  });

  it.each([303, 307])(
    'never follows a %s, which could take the photo elsewhere',
    async (status) => {
      const elsewhere = await listen(200);
      const storage = await listen(status, elsewhere.url);
      const adapter = new S3ObjectStorage(
        { ...NO_PHOTO_STORAGE, endpoint: storage.url },
        { now: () => new Date('2026-12-19T10:00:00Z') },
        () => undefined,
      );

      await expect(adapter.put('a/large.webp', Buffer.from('a photo'))).rejects.toThrow(
        new CodedError(CODES.PHOTO_STORAGE_UNAVAILABLE),
      );
      expect(storage.requests).toEqual(['PUT']);
      expect(elsewhere.requests).toEqual([]);
    },
  );
});
