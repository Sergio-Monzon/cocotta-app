import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  failingStep,
  judgeSetupFailure,
  parseComposePs,
  SETUP_STEPS,
} from '../check-setup-failure.mjs';

const COMPOSE_FILE = join(import.meta.dirname, '..', '..', 'compose.yaml');

/** The services that the `api` of `compose.yaml` waits for until they end with 0, in order. */
function stepsTheApiWaitsFor(compose) {
  const lines = compose.replaceAll('\r\n', '\n');
  // From `  api:` to the next service, two spaces in.
  const api = lines.split(/^ {2}api:\n/m)[1]?.split(/^ {2}[\w-]+:\n/m)[0] ?? '';
  return [...api.matchAll(/^ {6}([\w-]+):\n {8}condition: service_completed_successfully$/gm)].map(
    (match) => match[1],
  );
}

const POSTGRES = { Service: 'postgres', State: 'running', ExitCode: 0 };
const MIGRATED = { Service: 'migrate', State: 'exited', ExitCode: 0 };

describe('judgeSetupFailure', () => {
  it('passes when the step failed, Compose failed and the API was never started', () => {
    const containers = [
      POSTGRES,
      { Service: 'migrate', State: 'exited', ExitCode: 1 },
      { Service: 'api', State: 'created', ExitCode: 0 },
    ];

    expect(judgeSetupFailure({ step: 'migrate', upExitCode: 1, containers })).toEqual([]);
  });

  it('passes when Compose did not even create the API', () => {
    const containers = [POSTGRES, MIGRATED, { Service: 'seed', State: 'exited', ExitCode: 1 }];

    expect(judgeSetupFailure({ step: 'seed', upExitCode: 1, containers })).toEqual([]);
  });

  it('fails when the API started although the step failed', () => {
    const containers = [
      POSTGRES,
      MIGRATED,
      { Service: 'seed', State: 'exited', ExitCode: 1 },
      { Service: 'api', State: 'running', ExitCode: 0 },
    ];

    expect(judgeSetupFailure({ step: 'seed', upExitCode: 1, containers })).toEqual([
      'seed failed, and the API started anyway (running)',
    ]);
  });

  it('fails when the API started and stopped again', () => {
    const containers = [
      POSTGRES,
      { Service: 'migrate', State: 'exited', ExitCode: 1 },
      { Service: 'api', State: 'exited', ExitCode: 1 },
    ];

    expect(judgeSetupFailure({ step: 'migrate', upExitCode: 1, containers })).toEqual([
      'migrate failed, and the API started anyway (exited)',
    ]);
  });

  it('fails when Compose ends with 0 although the step failed', () => {
    const containers = [POSTGRES, { Service: 'migrate', State: 'exited', ExitCode: 1 }];

    expect(judgeSetupFailure({ step: 'migrate', upExitCode: 0, containers })).toEqual([
      'migrate failed, and `docker compose up` still ended with 0',
    ]);
  });

  it('fails when the step never ran, because then nothing was proved', () => {
    // Postgres did not start, so the seed never ran: Compose fails, but not for the seed.
    const containers = [
      { Service: 'postgres', State: 'exited', ExitCode: 1 },
      { Service: 'migrate', State: 'created', ExitCode: 0 },
      { Service: 'seed', State: 'created', ExitCode: 0 },
    ];

    expect(judgeSetupFailure({ step: 'seed', upExitCode: 1, containers })).toEqual([
      'seed did not run and fail as the control makes it (created, exit code 0)',
    ]);
  });
});

// The demo accounts joined the one-shot steps in M2 (T9). A step that the API waits for and that this
// check does not break would go unproved.
describe('SETUP_STEPS', () => {
  it('names every one-shot step that the API waits for in compose.yaml', async () => {
    const compose = await readFile(COMPOSE_FILE, 'utf8');

    expect(stepsTheApiWaitsFor(compose)).toEqual(SETUP_STEPS);
  });

  it('judges a failed demo-accounts step like any other', () => {
    const containers = [
      POSTGRES,
      MIGRATED,
      { Service: 'seed', State: 'exited', ExitCode: 0 },
      { Service: 'demo-accounts', State: 'exited', ExitCode: 1 },
      { Service: 'api', State: 'created', ExitCode: 0 },
    ];

    expect(judgeSetupFailure({ step: 'demo-accounts', upExitCode: 1, containers })).toEqual([]);
  });
});

describe('parseComposePs', () => {
  it('reads one JSON object per line, as recent versions of Compose print them', () => {
    const output = `${JSON.stringify(POSTGRES)}\n${JSON.stringify(MIGRATED)}\n`;

    expect(parseComposePs(output)).toEqual([POSTGRES, MIGRATED]);
  });

  it('reads a JSON array, as older versions of Compose print it', () => {
    expect(parseComposePs(JSON.stringify([POSTGRES, MIGRATED]))).toEqual([POSTGRES, MIGRATED]);
  });

  it('reads no output as no containers', () => {
    expect(parseComposePs('')).toEqual([]);
  });
});

// The step that creates the bucket runs in the image of the storage, which has no Node. Told to run
// `node`, it ended with 127, «not found», which says nothing of a step that fails.
describe('failingStep', () => {
  it.each(SETUP_STEPS)('makes %s end with 1, with nothing that its image may not have', (step) => {
    expect(failingStep(step)).toBe(
      `services:\n  ${step}:\n    entrypoint: ['sh', '-c', 'exit 1']\n    command: []\n`,
    );
  });
});
