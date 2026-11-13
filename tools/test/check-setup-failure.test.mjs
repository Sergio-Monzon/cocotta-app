import { describe, expect, it } from 'vitest';

import { judgeSetupFailure, parseComposePs } from '../check-setup-failure.mjs';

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
