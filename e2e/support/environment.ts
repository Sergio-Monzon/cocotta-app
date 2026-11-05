import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';

// Where `compose.yaml` publishes the web and the API with its default ports. A `.env` that changes
// those ports is read by Compose, not here.
export const WEB_URL = 'http://127.0.0.1:8080';
export const API_URL = 'http://127.0.0.1:3000';
export const HEALTH_URL = `${API_URL}/health`;

const REPOSITORY_ROOT = join(import.meta.dirname, '..', '..');

/** Runs `docker compose` from the repository root, as a person would. */
async function compose(...args: string[]): Promise<void> {
  await promisify(execFile)('docker', ['compose', ...args], {
    cwd: REPOSITORY_ROOT,
    timeout: 120_000,
  });
}

/**
 * Stops one Compose service while `body` runs, and starts it again afterwards, also when `body`
 * fails, so that no other test finds it stopped. `--wait` returns once the service is healthy.
 */
export async function whileServiceIsStopped(service: string, body: () => Promise<void>) {
  await compose('stop', service);
  try {
    await body();
  } finally {
    await compose('up', '--detach', '--no-deps', '--wait', service);
  }
}
