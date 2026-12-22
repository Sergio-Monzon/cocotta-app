import { readFile } from 'node:fs/promises';

import { GenericContainer, Wait, type StartedTestContainer } from 'testcontainers';

import type { PhotoStorageSettings } from '../../../src/recipes/adapters/storage/photo-storage-settings.js';

const COMPOSE_FILE = new URL('../../../../../compose.yaml', import.meta.url);
const KEY = 'integration-tests';
const BUCKET = 'recipe-photos';

export interface PhotoStorageContainer {
  container: StartedTestContainer;
  settings: PhotoStorageSettings;
  /** Every file of the bucket, whatever the database says. */
  files(): Promise<string[]>;
}

/** The storage of Compose, in the version that `compose.yaml` pins, with an empty bucket. */
export async function startPhotoStorage(): Promise<PhotoStorageContainer> {
  const compose = await readFile(COMPOSE_FILE, 'utf8');
  const image = /^\s*image:\s*(pgsty\/silo:\S+)\s*$/m.exec(compose)?.[1];
  if (image === undefined) throw new Error('compose.yaml names no image of Silo.');
  const container = await new GenericContainer(image)
    .withCommand(['server', '/data'])
    .withEnvironment({ MINIO_ROOT_USER: KEY, MINIO_ROOT_PASSWORD: KEY })
    .withExposedPorts(9000)
    .withWaitStrategy(Wait.forHttp('/minio/health/live', 9000))
    .start();

  async function mcli(...args: string[]): Promise<string> {
    const { exitCode, output } = await container.exec(['mcli', '--json', ...args]);
    if (exitCode !== 0) throw new Error(`mcli ${args.join(' ')} failed: ${output}`);
    return output;
  }
  await mcli('alias', 'set', 'local', 'http://127.0.0.1:9000', KEY, KEY);
  await mcli('mb', `local/${BUCKET}`);

  const endpoint = `http://${container.getHost()}:${String(container.getMappedPort(9000))}`;
  return {
    container,
    settings: {
      endpoint,
      publicEndpoint: endpoint,
      bucket: BUCKET,
      region: 'auto',
      accessKeyId: KEY,
      secretKey: KEY,
    },
    files: async () =>
      (await mcli('ls', '--recursive', `local/${BUCKET}`))
        .split('\n')
        .filter((line) => line.trim() !== '')
        .map((line) => (JSON.parse(line) as { key: string }).key)
        .sort(),
  };
}
