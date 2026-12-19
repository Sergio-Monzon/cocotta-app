import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { checkDeployConfig, report, SETTINGS } from '../check-deploy-config.mjs';

const SCRIPT = join(import.meta.dirname, '..', 'check-deploy-config.mjs');

/** A complete setup, with the shape of real values and none of them real. */
const READY = {
  GCP_PROJECT_ID: 'cocotta-demo',
  GCP_WORKLOAD_IDENTITY_PROVIDER:
    'projects/123456789012/locations/global/workloadIdentityPools/github/providers/cocotta',
  GCP_DEPLOY_SERVICE_ACCOUNT: 'cocotta-deploy@cocotta-demo.iam.gserviceaccount.com',
  GCP_RUNTIME_SERVICE_ACCOUNT: 'cocotta-runtime@cocotta-demo.iam.gserviceaccount.com',
  FIREBASE_WEB_API_KEY: 'web-key_for-the-tests-0',
  CLOUDFLARE_ACCOUNT_ID: '0123456789abcdef0123456789abcdef',
  CLOUDFLARE_PAGES_PROJECT: 'cocotta',
  PAGES_ORIGIN: 'https://cocotta.pages.dev',
  PHOTO_STORAGE_ACCESS_KEY_ID: 'fedcba9876543210fedcba9876543210',
  CLOUDFLARE_API_TOKEN_SET: 'true',
};

const API_DSN = 'https://0123456789abcdef0123456789abcdef@o1.ingest.de.sentry.io/1';
const WEB_DSN = 'https://fedcba9876543210fedcba9876543210@o1.ingest.de.sentry.io/2';

describe('checkDeployConfig', () => {
  it('lists every required setting, the secret last', () => {
    expect(SETTINGS).toEqual([
      'GCP_PROJECT_ID',
      'GCP_WORKLOAD_IDENTITY_PROVIDER',
      'GCP_DEPLOY_SERVICE_ACCOUNT',
      'GCP_RUNTIME_SERVICE_ACCOUNT',
      'FIREBASE_WEB_API_KEY',
      'CLOUDFLARE_ACCOUNT_ID',
      'CLOUDFLARE_PAGES_PROJECT',
      'PAGES_ORIGIN',
      'PHOTO_STORAGE_ACCESS_KEY_ID',
      'CLOUDFLARE_API_TOKEN_SET',
    ]);
  });

  // R2 shows both together, and the secret one is twice as long (ADR-0016). Nothing here may repeat it.
  it('refuses the secret key of the photo storage in place of its id, and never repeats it', () => {
    const pasted = 'ab'.repeat(32);
    const { state, problems } = checkDeployConfig({
      ...READY,
      PHOTO_STORAGE_ACCESS_KEY_ID: pasted,
    });

    expect(state).toBe('incomplete');
    expect(problems).toEqual([
      'PHOTO_STORAGE_ACCESS_KEY_ID must be the Access Key ID that R2 shows: 32 lowercase ' +
        'hexadecimal digits. If it is the Secret Access Key, which has 64, delete this variable and ' +
        'create another key (docs/despliegue.md)',
    ]);
    expect(problems.join()).not.toContain(pasted);
  });

  it('calls a repository with no setting unconfigured, which skips the deploy', () => {
    expect(checkDeployConfig({})).toEqual({ state: 'unconfigured', problems: [] });
  });

  it('counts empty values, spaces and a missing secret as no setting', () => {
    const env = { GCP_PROJECT_ID: '', PAGES_ORIGIN: '  ', CLOUDFLARE_API_TOKEN_SET: 'false' };

    expect(checkDeployConfig(env)).toEqual({ state: 'unconfigured', problems: [] });
  });

  it('does not count the Sentry DSNs, which are optional', () => {
    const env = { SENTRY_API_DSN: API_DSN, SENTRY_WEB_DSN: WEB_DSN };

    expect(checkDeployConfig(env)).toEqual({ state: 'unconfigured', problems: [] });
  });

  it('is ready with every setting in its shape', () => {
    expect(checkDeployConfig(READY)).toEqual({ state: 'ready', problems: [] });
  });

  it('is ready with the two Sentry DSNs too', () => {
    const env = { ...READY, SENTRY_API_DSN: API_DSN, SENTRY_WEB_DSN: WEB_DSN };

    expect(checkDeployConfig(env)).toEqual({ state: 'ready', problems: [] });
  });

  it('names every missing setting when the setup was started', () => {
    expect(checkDeployConfig({ GCP_PROJECT_ID: 'cocotta-demo' })).toEqual({
      state: 'incomplete',
      problems: [
        'The variable GCP_WORKLOAD_IDENTITY_PROVIDER is not set',
        'The variable GCP_DEPLOY_SERVICE_ACCOUNT is not set',
        'The variable GCP_RUNTIME_SERVICE_ACCOUNT is not set',
        'The variable FIREBASE_WEB_API_KEY is not set',
        'The variable CLOUDFLARE_ACCOUNT_ID is not set',
        'The variable CLOUDFLARE_PAGES_PROJECT is not set',
        'The variable PAGES_ORIGIN is not set',
        'The variable PHOTO_STORAGE_ACCESS_KEY_ID is not set',
        'The secret CLOUDFLARE_API_TOKEN is not set',
      ],
    });
  });

  it('counts the secret alone as a started setup', () => {
    const { state, problems } = checkDeployConfig({ CLOUDFLARE_API_TOKEN_SET: 'true' });

    expect(state).toBe('incomplete');
    expect(problems).toHaveLength(9);
    expect(problems).not.toContain('The secret CLOUDFLARE_API_TOKEN is not set');
  });

  it.each([
    ['GCP_PROJECT_ID', 'Cocotta-Demo'],
    ['GCP_PROJECT_ID', 'cocotta-demo '],
    ['GCP_WORKLOAD_IDENTITY_PROVIDER', 'github'],
    [
      'GCP_WORKLOAD_IDENTITY_PROVIDER',
      'projects/cocotta-demo/locations/global/workloadIdentityPools/github/providers/cocotta',
    ],
    ['GCP_DEPLOY_SERVICE_ACCOUNT', 'cocotta-deploy'],
    ['GCP_RUNTIME_SERVICE_ACCOUNT', 'someone@example.com'],
    ['CLOUDFLARE_ACCOUNT_ID', '0123456789ABCDEF0123456789ABCDEF'],
    ['CLOUDFLARE_ACCOUNT_ID', '0123456789abcdef'],
    ['CLOUDFLARE_PAGES_PROJECT', 'Cocotta Demo'],
    ['PAGES_ORIGIN', 'https://cocotta.pages.dev/'],
    ['PAGES_ORIGIN', 'http://cocotta.pages.dev'],
    ['PAGES_ORIGIN', 'https://cocotta.example.com'],
    ['PAGES_ORIGIN', 'https://main.cocotta.pages.dev'],
  ])('rejects %s = %j, naming the variable and the value', (name, value) => {
    const { state, problems } = checkDeployConfig({ ...READY, [name]: value });

    expect(state).toBe('incomplete');
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(name);
    expect(problems[0]).toContain(JSON.stringify(value));
  });

  it('rejects a service account of another project', () => {
    const env = {
      ...READY,
      GCP_RUNTIME_SERVICE_ACCOUNT: 'cocotta-runtime@another-project.iam.gserviceaccount.com',
    };

    expect(checkDeployConfig(env).problems).toEqual([
      'GCP_RUNTIME_SERVICE_ACCOUNT belongs to the project another-project, not to GCP_PROJECT_ID (cocotta-demo)',
    ]);
  });

  it('rejects one service account for both jobs, because each one gets other roles', () => {
    const env = { ...READY, GCP_RUNTIME_SERVICE_ACCOUNT: READY.GCP_DEPLOY_SERVICE_ACCOUNT };

    expect(checkDeployConfig(env).problems).toEqual([
      'GCP_DEPLOY_SERVICE_ACCOUNT and GCP_RUNTIME_SERVICE_ACCOUNT must be two different accounts',
    ]);
  });

  it.each([
    ['SENTRY_API_DSN', 'not-a-url'],
    ['SENTRY_API_DSN', 'http://0123456789abcdef0123456789abcdef@o1.ingest.de.sentry.io/1'],
    ['SENTRY_WEB_DSN', 'https://public:secret@o1.ingest.de.sentry.io/2'],
    ['SENTRY_WEB_DSN', 'https://0123456789abcdef0123456789abcdef@o1.ingest.de.sentry.io/2,3'],
  ])('rejects %s with another shape, without repeating it', (name, value) => {
    const { state, problems } = checkDeployConfig({ ...READY, [name]: value });

    expect(state).toBe('incomplete');
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(name);
    expect(problems[0]).not.toContain(value);
  });

  // The web key is public, but this script never repeats it, as a DSN.
  it.each([
    ['a colon, which the SDK refuses', 'web:key'],
    ['a space copied with it', 'web-key_for-the-tests-0 '],
    ['quotes copied with it', '"web-key_for-the-tests-0"'],
    ['a second line', 'web-key_for-the-tests-0\nanother'],
    ['the filler of the emulator', 'emulator-accepts-any-key'],
  ])('rejects FIREBASE_WEB_API_KEY with %s, without repeating it', (_, value) => {
    const { state, problems } = checkDeployConfig({ ...READY, FIREBASE_WEB_API_KEY: value });

    expect(state).toBe('incomplete');
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('FIREBASE_WEB_API_KEY');
    expect(problems[0]).not.toContain(value.trim());
  });

  it('rejects one DSN for the API and the web, which are two Sentry projects', () => {
    const env = { ...READY, SENTRY_API_DSN: API_DSN, SENTRY_WEB_DSN: API_DSN };

    expect(checkDeployConfig(env).problems).toEqual([
      'SENTRY_API_DSN and SENTRY_WEB_DSN must come from two Sentry projects, one for each (ADR-0006)',
    ]);
  });
});

describe('report', () => {
  it('skips with a notice and a summary when nothing is set', () => {
    const { output, lines, summary, exitCode } = report({ state: 'unconfigured', problems: [] });

    expect(output).toBe('ready=false\n');
    expect(exitCode).toBe(0);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^::notice title=Deploy skipped::.*docs\/despliegue\.md/);
    expect(summary).toMatch(/^### Deploy skipped\n\n.*docs\/despliegue\.md/);
  });

  it('fails with one error per problem when the setup is incomplete', () => {
    const problems = [
      'The variable PAGES_ORIGIN is not set',
      'The secret CLOUDFLARE_API_TOKEN is not set',
    ];

    const { output, lines, summary, exitCode } = report({ state: 'incomplete', problems });

    expect(output).toBe('ready=false\n');
    expect(exitCode).toBe(1);
    expect(lines).toEqual([
      '::error title=Deploy setup incomplete::The variable PAGES_ORIGIN is not set',
      '::error title=Deploy setup incomplete::The secret CLOUDFLARE_API_TOKEN is not set',
    ]);
    expect(summary).toContain('- The variable PAGES_ORIGIN is not set\n');
    expect(summary).toContain('- The secret CLOUDFLARE_API_TOKEN is not set\n');
  });

  it('escapes what GitHub would read as the end of an annotation', () => {
    const { lines } = report({ state: 'incomplete', problems: ['100% wrong\nsecond line'] });

    expect(lines).toEqual(['::error title=Deploy setup incomplete::100%25 wrong%0Asecond line']);
  });

  it('lets the deploy run when every setting is there', () => {
    const { output, summary, exitCode } = report({ state: 'ready', problems: [] });

    expect(output).toBe('ready=true\n');
    expect(summary).toBeUndefined();
    expect(exitCode).toBe(0);
  });
});

describe('the script, as the workflow runs it', () => {
  let folder;

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'cocotta-deploy-config-'));
  });

  afterEach(async () => {
    await rm(folder, { recursive: true, force: true });
  });

  /** Runs the script with only these settings, writing to fresh output and summary files. */
  async function run(settings) {
    const env = Object.fromEntries(
      Object.entries(process.env).filter(
        ([name]) => !/^(GCP_|FIREBASE_|CLOUDFLARE_|PAGES_|SENTRY_)/.test(name),
      ),
    );
    const files = {
      GITHUB_OUTPUT: join(folder, 'output'),
      GITHUB_STEP_SUMMARY: join(folder, 'summary'),
    };
    let code = 0;
    let stdout;
    try {
      ({ stdout } = await promisify(execFile)(process.execPath, [SCRIPT], {
        env: { ...env, ...files, ...settings },
      }));
    } catch (error) {
      code = error.code;
      stdout = error.stdout;
    }
    const read = (path) => readFile(path, 'utf8').catch(() => '');
    return {
      code,
      stdout,
      output: await read(files.GITHUB_OUTPUT),
      summary: await read(files.GITHUB_STEP_SUMMARY),
    };
  }

  it('writes ready=false and a summary, and ends with 0, with no setting', async () => {
    const { code, stdout, output, summary } = await run({});

    expect(code).toBe(0);
    expect(output).toBe('ready=false\n');
    expect(stdout).toContain('::notice title=Deploy skipped::');
    expect(summary).toContain('### Deploy skipped');
  });

  it('ends with 1 and names what is missing, with part of the setup', async () => {
    const { code, stdout, output } = await run({ GCP_PROJECT_ID: 'cocotta-demo' });

    expect(code).toBe(1);
    expect(output).toBe('ready=false\n');
    expect(stdout).toContain('The variable PAGES_ORIGIN is not set');
  });

  it('writes ready=true with the whole setup', async () => {
    const { code, output, summary } = await run(READY);

    expect(code).toBe(0);
    expect(output).toBe('ready=true\n');
    expect(summary).toBe('');
  });
});
