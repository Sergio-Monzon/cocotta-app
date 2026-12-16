import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';

// Where `compose.yaml` publishes the web and the API with its default ports. A `.env` that changes
// those ports is read by Compose, not here.
export const WEB_URL = 'http://127.0.0.1:8080';
export const API_URL = 'http://127.0.0.1:3000';
export const HEALTH_URL = `${API_URL}/health`;
// The Firebase Auth emulator of Compose, and its demo project, the one that `compose.yaml` names.
export const EMULATOR_URL = 'http://127.0.0.1:9099';
export const EMULATOR_PROJECT = 'demo-cocotta';
// The Firebase Auth emulator, which takes any API key: the web SDK always sends one.
export const EMULATOR_SIGN_IN_URL =
  'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-api-key';
// Creates a user in the emulator only, with no account in the API: an orphan of Identity Platform.
export const EMULATOR_SIGN_UP_URL =
  'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key';

const REPOSITORY_ROOT = join(import.meta.dirname, '..', '..');

/** Runs `docker compose` from the repository root, as a person would. */
async function compose(...args: string[]): Promise<void> {
  await promisify(execFile)('docker', ['compose', ...args], {
    cwd: REPOSITORY_ROOT,
    timeout: 120_000,
  });
}

/** Starts a service again. A passing Docker error should not leave it stopped for the whole run. */
async function restart(service: string, attempts = 3): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await compose('up', '--detach', '--no-deps', '--wait', service);
      return;
    } catch (error) {
      if (attempt >= attempts) throw error;
    }
  }
}

/**
 * Stops one Compose service while `body` runs, and starts it again afterwards, also when `body`
 * fails, so that no other test finds it stopped. `--wait` returns once the service is healthy. If
 * the restart fails too, both errors are reported, so it never hides why the test failed.
 */
export async function whileServiceIsStopped(service: string, body: () => Promise<void>) {
  await compose('stop', service);
  let failure: { error: unknown } | undefined;
  try {
    await body();
  } catch (error) {
    failure = { error };
  }
  try {
    await restart(service);
  } catch (restartError) {
    throw new AggregateError(
      failure ? [failure.error, restartError] : [restartError],
      `Could not start "${service}" again, so the rest of the run will find it stopped.`,
      { cause: restartError },
    );
  }
  if (failure) throw failure.error;
}
