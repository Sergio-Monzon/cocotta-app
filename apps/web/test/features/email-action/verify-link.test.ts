import { describe, expect, it, vi } from 'vitest';

import {
  applyVerifyLink,
  refreshVerifiedSession,
} from '../../../src/features/email-action/verify-link';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import type { SessionActions } from '../../../src/shared/session/session';

const CODE = 'oob-code-sentinel-5a4b3c';

/** The session of the page, as c9 uses it for a link to verify the email, with what it answers. */
function dependencies({ apply, refresh }: { apply?: Error; refresh?: Error } = {}) {
  const session = {
    applyVerificationCode: vi.fn<SessionActions['applyVerificationCode']>(() =>
      apply === undefined ? Promise.resolve() : Promise.reject(apply),
    ),
    refreshEmailVerification: vi.fn<SessionActions['refreshEmailVerification']>(() =>
      refresh === undefined ? Promise.resolve({ emailVerified: true }) : Promise.reject(refresh),
    ),
  };
  return { session, reportError: vi.fn<ReportHandledError>() };
}

/** The one error reported, which must be a code and nothing else. */
function reportedCode(reportError: ReturnType<typeof dependencies>['reportError']): string {
  expect(reportError).toHaveBeenCalledOnce();
  const [error] = reportError.mock.calls[0] ?? [];
  expect(error).toBeInstanceOf(CodedError);
  expect(error?.cause).toBeUndefined();
  expect(JSON.stringify(error, Object.getOwnPropertyNames(error))).not.toContain(CODE);
  return error?.message ?? '';
}

// G2 § 15, c9: on arrival, the code of the link is applied with Identity Platform, which uses it up
// and marks the email verified (ADR-0011).
describe('applyVerifyLink', () => {
  it('applies the code, and says that the email is verified', async () => {
    const deps = dependencies();

    await expect(applyVerifyLink(deps, CODE)).resolves.toEqual({ kind: 'verified' });

    expect(deps.session.applyVerificationCode).toHaveBeenCalledExactlyOnceWith(CODE);
    expect(deps.session.refreshEmailVerification).not.toHaveBeenCalled();
    expect(deps.reportError).not.toHaveBeenCalled();
  });

  // AUTH-2: a code used, expired or never issued gives the same error state.
  it('gives the error state to a link that no longer serves, and reports nothing', async () => {
    const deps = dependencies({ apply: new CodedError(CODES.IDENTITY_ACTION_CODE_REJECTED) });

    await expect(applyVerifyLink(deps, CODE)).resolves.toEqual({ kind: 'unusable' });

    expect(deps.reportError).not.toHaveBeenCalled();
  });

  it.each([CODES.IDENTITY_NETWORK_FAILED, CODES.IDENTITY_SDK_UNAVAILABLE])(
    'gives %s the error without connection, and reports nothing',
    async (code) => {
      const deps = dependencies({ apply: new CodedError(code) });

      await expect(applyVerifyLink(deps, CODE)).resolves.toEqual({
        kind: 'error',
        errorId: 'comun.sin_conexion',
      });

      expect(deps.reportError).not.toHaveBeenCalled();
    },
  );

  // The session already reported the SDK that refused to start.
  it('gives IDENTITY_SDK_START_FAILED the error of the server, and reports nothing', async () => {
    const deps = dependencies({ apply: new CodedError(CODES.IDENTITY_SDK_START_FAILED) });

    await expect(applyVerifyLink(deps, CODE)).resolves.toEqual({
      kind: 'error',
      errorId: 'comun.error_servidor',
    });

    expect(deps.reportError).not.toHaveBeenCalled();
  });

  it.each([
    new CodedError(CODES.IDENTITY_VERIFICATION_CODE_FAILED),
    new CodedError(CODES.IDENTITY_SESSION_ENDED),
    new Error(`Something else with ${CODE}`),
  ])(
    'gives any other failure the error of the server, reported by its code (%#)',
    async (failure) => {
      const deps = dependencies({ apply: failure });

      await expect(applyVerifyLink(deps, CODE)).resolves.toEqual({
        kind: 'error',
        errorId: 'comun.error_servidor',
      });

      expect(reportedCode(deps.reportError)).toBe(CODES.IDENTITY_VERIFICATION_CODE_FAILED);
    },
  );

  it('works without a reporter, as in a build without Sentry', async () => {
    const { session } = dependencies({ apply: new Error('Something else') });

    await expect(applyVerifyLink({ session }, CODE)).resolves.toEqual({
      kind: 'error',
      errorId: 'comun.error_servidor',
    });
  });
});

// Once the code is applied, the person signed in here gets a new token, which says that the email
// is verified, so that the API reads it (ADR-0011). The link has done its work whatever happens.
describe('refreshVerifiedSession', () => {
  it('asks the session for the new token', async () => {
    const deps = dependencies();

    await refreshVerifiedSession(deps);

    expect(deps.session.refreshEmailVerification).toHaveBeenCalledOnce();
    expect(deps.session.applyVerificationCode).not.toHaveBeenCalled();
    expect(deps.reportError).not.toHaveBeenCalled();
  });

  // As on c7: the session ended elsewhere, no network and the throttle are no bugs. The next «Ya lo
  // verifiqué» of c7 asks again for a person still signed in.
  it.each([
    CODES.IDENTITY_SESSION_ENDED,
    CODES.IDENTITY_NETWORK_FAILED,
    CODES.IDENTITY_SDK_UNAVAILABLE,
    CODES.IDENTITY_VERIFICATION_THROTTLED,
  ])('resolves without a report when the session says %s', async (code) => {
    const deps = dependencies({ refresh: new CodedError(code) });

    await expect(refreshVerifiedSession(deps)).resolves.toBeUndefined();

    expect(deps.reportError).not.toHaveBeenCalled();
  });

  it.each([new CodedError(CODES.IDENTITY_VERIFICATION_FAILED), new Error('Something else')])(
    'resolves, and reports any other failure by its code (%#)',
    async (failure) => {
      const deps = dependencies({ refresh: failure });

      await expect(refreshVerifiedSession(deps)).resolves.toBeUndefined();

      expect(reportedCode(deps.reportError)).toBe(CODES.IDENTITY_VERIFICATION_FAILED);
    },
  );

  it('works without a reporter, as in a build without Sentry', async () => {
    const { session } = dependencies({ refresh: new Error('Something else') });

    await expect(refreshVerifiedSession({ session })).resolves.toBeUndefined();
  });
});
