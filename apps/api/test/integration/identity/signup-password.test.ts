import { randomUUID } from 'node:crypto';
import { inspect } from 'node:util';

import type { TestingModule } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { IdentityProvider } from '../../../src/accounts/application/ports/identity-provider.js';
import { CodedError } from '../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../src/shared/errors/codes.js';
import {
  emulatorProjectId,
  startFirebaseAuthEmulator,
  startIdentity,
  UNREACHABLE_EMULATOR,
  type FirebaseAuthEmulator,
} from '../support/firebase-auth.js';

// D-SIGNUPPASS: the password goes through the API once, at sign-up, to reach Identity Platform, and
// the API never keeps it, logs it or reports it (ADR-0011). This is the part of the proof that the
// adapter owns: whatever it returns, throws or writes while it creates the user. The rest, through
// HTTP, the logs of the API and the fake Sentry, comes with the sign-up endpoint (T7).
//
// Only a test value, but one that no other text contains, so that finding it anywhere means a leak.
const RECOGNIZABLE = 'plum-violin-harbor-only-for-tests';

/** Every text that an error can end up as: in a log, in JSON, in Sentry, along its causes. */
function textsOf(error: unknown): string[] {
  const texts: string[] = [];
  let current: unknown = error;
  while (current !== undefined && current !== null) {
    texts.push(inspect(current, { showHidden: true, depth: null }), JSON.stringify(current));
    if (!(current instanceof Error)) break;
    texts.push(current.message, String(current.stack));
    current = current.cause;
  }
  return texts;
}

/**
 * Runs `call` and keeps everything written meanwhile to stdout, stderr, the console and the process
 * warnings. Vitest takes over the console, so it is watched apart from the streams.
 */
async function capture(
  call: () => Promise<unknown>,
): Promise<{ outcome: unknown; output: string[] }> {
  const output: string[] = [];
  const keep = (...parts: unknown[]) => {
    output.push(parts.map((part) => inspect(part, { depth: null })).join(' '));
  };
  const streams = [process.stdout, process.stderr].map((stream) =>
    vi.spyOn(stream, 'write').mockImplementation((chunk: unknown) => {
      keep(chunk);
      return true;
    }),
  );
  const consoles = (['log', 'info', 'warn', 'error', 'debug', 'trace'] as const).map((method) =>
    vi.spyOn(console, method).mockImplementation(keep),
  );
  const onWarning = (warning: Error) => {
    keep(warning);
  };
  process.on('warning', onWarning);
  try {
    return { outcome: await call().catch((error: unknown) => error), output };
  } finally {
    process.off('warning', onWarning);
    for (const spy of [...streams, ...consoles]) spy.mockRestore();
  }
}

function expectNowhere(outcome: unknown, output: string[]): void {
  for (const text of [...textsOf(outcome), ...output]) expect(text).not.toContain(RECOGNIZABLE);
}

function newUser(): { uid: string; email: string; password: string } {
  const uid = randomUUID();
  return { uid, email: `person-${uid}@example.com`, password: RECOGNIZABLE };
}

describe('the password at sign-up, in the adapter (D-SIGNUPPASS)', () => {
  let emulator: FirebaseAuthEmulator | undefined;

  beforeAll(async () => {
    emulator = await startFirebaseAuthEmulator();
  });

  afterAll(async () => {
    await emulator?.stop();
  });

  describe('when the emulator answers', () => {
    let moduleRef: TestingModule | undefined;
    let identity: IdentityProvider;

    beforeAll(async () => {
      if (emulator === undefined) throw new Error('No emulator: beforeAll did not finish.');
      ({ moduleRef, identity } = await startIdentity(emulator.projectId, emulator.host));
    });

    afterAll(async () => {
      await moduleRef?.close();
      vi.unstubAllEnvs();
    });

    it('never returns it nor writes it, when the user is created', async () => {
      const user = newUser();

      const { outcome, output } = await capture(() => identity.createUser(user));

      expect(outcome).toBe(user.uid);
      expectNowhere(outcome, output);
    });

    // The error of the Admin SDK keeps the request that failed, password included: kept as the cause
    // of the coded error, it would make this test fail. Only the code travels on.
    it('never throws it nor writes it, when the email already has an account', async () => {
      const first = newUser();
      await identity.createUser(first);

      const { outcome, output } = await capture(() =>
        identity.createUser({ ...newUser(), email: first.email }),
      );

      expect(outcome).toBeInstanceOf(CodedError);
      expect((outcome as CodedError).code).toBe(CODES.IDENTITY_EMAIL_EXISTS);
      expectNowhere(outcome, output);
    });
  });

  describe('when the emulator does not answer', () => {
    let moduleRef: TestingModule | undefined;
    let identity: IdentityProvider;

    beforeAll(async () => {
      ({ moduleRef, identity } = await startIdentity(
        await emulatorProjectId(),
        UNREACHABLE_EMULATOR,
      ));
    });

    afterAll(async () => {
      await moduleRef?.close();
      vi.unstubAllEnvs();
    });

    // Here too, the error of the Admin SDK keeps the request, through the error of its HTTP client.
    it('never throws it nor writes it', async () => {
      const { outcome, output } = await capture(() => identity.createUser(newUser()));

      expect(outcome).toBeInstanceOf(CodedError);
      expect((outcome as CodedError).code).toBe(CODES.IDENTITY_PROVIDER_UNAVAILABLE);
      expectNowhere(outcome, output);
    });
  });
});
