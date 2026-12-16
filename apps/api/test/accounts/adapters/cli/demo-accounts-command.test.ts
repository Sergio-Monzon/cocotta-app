import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { runDemoAccountsCommand } from '../../../../src/accounts/adapters/cli/demo-accounts-command.js';
import { recordingOutput } from '../../../support/recording-output.js';

// Without Docker: only what the command refuses before it connects to anything. What it does with
// the tables and the emulator is in `test/integration/accounts/demo-accounts.test.ts`.

const SEEDS = fileURLToPath(new URL('../../../../seeds/demo/', import.meta.url));
const EMULATOR = {
  DATABASE_URL: 'postgres://cocotta:a-password-to-hide@127.0.0.1:1/cocotta',
  FIREBASE_PROJECT_ID: 'demo-cocotta',
  FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:1',
};

async function refused(args: string[], env: Record<string, string | undefined> = EMULATOR) {
  const output = recordingOutput();
  const exitCode = await runDemoAccountsCommand(args, env, output);
  expect(exitCode).toBe(1);
  expect(output.text()).not.toContain('a-password-to-hide');
  return output.text();
}

describe('The command of the demo accounts, before it connects (T9)', () => {
  let folder = '';

  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), 'cocotta-demo-accounts-'));
  });

  afterAll(async () => {
    await rm(folder, { recursive: true, force: true });
  });

  it('needs the folder of the demo data', async () => {
    expect(await refused([])).toContain('Usage:');
  });

  it('refuses an option that it does not know, or a reset with no alias', async () => {
    expect(await refused([SEEDS, '--reset'])).toContain('Usage:');
    expect(await refused([SEEDS, '--reset-password'])).toContain('Usage:');
  });

  it('needs DATABASE_URL, and never repeats it', async () => {
    expect(await refused([SEEDS], { ...EMULATOR, DATABASE_URL: undefined })).toContain(
      'DATABASE_URL_MISSING',
    );
    expect(
      await refused([SEEDS], {
        ...EMULATOR,
        DATABASE_URL: 'mysql://cocotta:a-password-to-hide@localhost/cocotta',
      }),
    ).toContain('DATABASE_URL_INVALID');
  });

  it('needs FIREBASE_PROJECT_ID, and refuses the emulator where it could be real (ADR-0011)', async () => {
    expect(await refused([SEEDS], { ...EMULATOR, FIREBASE_PROJECT_ID: undefined })).toContain(
      'FIREBASE_PROJECT_ID is not set',
    );
    expect(await refused([SEEDS], { ...EMULATOR, K_SERVICE: 'cocotta-api' })).toContain(
      'K_SERVICE',
    );
    expect(await refused([SEEDS], { ...EMULATOR, FIREBASE_PROJECT_ID: 'cocotta-real' })).toContain(
      'does not start with demo-',
    );
  });

  it('says so when the folder has no accounts.json', async () => {
    expect(await refused([folder])).toContain('accounts.json');
  });

  it('names each problem of the file, without the passwords', async () => {
    await writeFile(
      join(folder, 'accounts.json'),
      JSON.stringify({
        timeZone: 'Europe/Madrid',
        readme: {
          id: 'readme',
          alias: 'demo',
          email: 'demo@example.com',
          password: 'cocotta-a-password-to-hide',
        },
        private: [],
      }),
    );

    const text = await refused([folder]);

    expect(text).toContain('readme.password: contains_context');
  });

  it('refuses a file that is not JSON', async () => {
    await writeFile(join(folder, 'accounts.json'), '{ "timeZone": ');

    expect(await refused([folder])).toContain('accounts.json is not JSON');
  });

  it('says that nothing was set up when the database does not answer, without its password', async () => {
    const text = await refused([SEEDS]);

    expect(text).toContain('The demo accounts were not set up.');
  });

  it('resets only the password of a private account that the file names', async () => {
    expect(await refused([SEEDS, '--reset-password', 'nadie'])).toContain(
      'nadie is not a private demo account',
    );
    // The README account is always restored, with the password that the README publishes.
    expect(await refused([SEEDS, '--reset-password', 'demo'])).toContain(
      'demo is not a private demo account',
    );
  });
});
