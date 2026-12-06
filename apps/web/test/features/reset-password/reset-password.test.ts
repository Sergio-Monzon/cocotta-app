import { describe, expect, it, vi } from 'vitest';

import { requestResetLink } from '../../../src/features/reset-password/reset-password';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import type { SessionActions } from '../../../src/shared/session/session';

const EMAIL = 'demo@example.com';

/** The session of the page, as c8 uses it: it asks for the link, and the test says what happens. */
function dependencies(failure?: Error) {
  const sendPasswordResetEmail = vi.fn<SessionActions['sendPasswordResetEmail']>(() =>
    failure === undefined ? Promise.resolve() : Promise.reject(failure),
  );
  const reportError = vi.fn<ReportHandledError>();
  return { session: { sendPasswordResetEmail }, reportError };
}

// G2 § 15, c8, and AUTH-2: «Enviar el enlace» asks Identity Platform for the link and gives the same
// neutral confirmation to any address that is well formed, with an account or without one.
describe('requestResetLink', () => {
  it('asks for the link for the address written, and says that it was sent', async () => {
    const deps = dependencies();

    await expect(requestResetLink(deps, EMAIL)).resolves.toEqual({ kind: 'sent' });

    expect(deps.session.sendPasswordResetEmail).toHaveBeenCalledExactlyOnceWith(EMAIL);
    expect(deps.reportError).not.toHaveBeenCalled();
  });

  // G2 § 15, c8: `cuenta.correo.error.formato`, in the field, with the rule of the domain that the
  // sign-up of the API uses too (`parseEmail`). Identity Platform is never asked.
  it.each(['', 'demo', 'demo@', 'demo@example', 'de mo@example.com', '@example.com'])(
    'refuses %j in its field, before asking for anything',
    async (written) => {
      const deps = dependencies();

      await expect(requestResetLink(deps, written)).resolves.toEqual({
        kind: 'field-error',
        errorId: 'cuenta.correo.error.formato',
      });

      expect(deps.session.sendPasswordResetEmail).not.toHaveBeenCalled();
    },
  );

  // G2 gives c8 no text for the throttle, so it says what it says to any address: a text of its
  // own would tell whoever tries many addresses which of them Identity Platform counted.
  it('says the same neutral confirmation when Identity Platform stops the requests', async () => {
    const deps = dependencies(new CodedError(CODES.IDENTITY_RESET_THROTTLED));

    await expect(requestResetLink(deps, EMAIL)).resolves.toEqual({ kind: 'sent' });

    expect(deps.reportError).not.toHaveBeenCalled();
  });

  it('puts an address that Identity Platform refuses in its field', async () => {
    const deps = dependencies(new CodedError(CODES.IDENTITY_EMAIL_REJECTED));

    await expect(requestResetLink(deps, EMAIL)).resolves.toEqual({
      kind: 'field-error',
      errorId: 'cuenta.correo.error.formato',
    });
  });

  it.each([CODES.IDENTITY_NETWORK_FAILED, CODES.IDENTITY_SDK_UNAVAILABLE])(
    'gives %s the error without connection, and reports nothing',
    async (code) => {
      const deps = dependencies(new CodedError(code));

      await expect(requestResetLink(deps, EMAIL)).resolves.toEqual({
        kind: 'error',
        errorId: 'comun.sin_conexion',
      });

      expect(deps.reportError).not.toHaveBeenCalled();
    },
  );

  // The session reported it once, when it started (ADR-0011).
  it('gives an SDK that refused to start the error of the server, and reports it no more', async () => {
    const deps = dependencies(new CodedError(CODES.IDENTITY_SDK_START_FAILED));

    await expect(requestResetLink(deps, EMAIL)).resolves.toEqual({
      kind: 'error',
      errorId: 'comun.error_servidor',
    });

    expect(deps.reportError).not.toHaveBeenCalled();
  });

  it.each([
    new CodedError(CODES.IDENTITY_RESET_EMAIL_FAILED),
    new Error(`Something failed for ${EMAIL}`),
  ])(
    'reports anything else with its code alone, and gives the error of the server (%#)',
    async (failure) => {
      const deps = dependencies(failure);

      await expect(requestResetLink(deps, EMAIL)).resolves.toEqual({
        kind: 'error',
        errorId: 'comun.error_servidor',
      });

      expect(deps.reportError).toHaveBeenCalledOnce();
      const [reported] = deps.reportError.mock.calls[0] ?? [];
      expect(reported).toMatchObject({ code: CODES.IDENTITY_RESET_EMAIL_FAILED });
      expect(reported).not.toHaveProperty('cause');
      expect(JSON.stringify(reported, Object.getOwnPropertyNames(reported))).not.toContain(EMAIL);
    },
  );

  it('works without a reporter too, as in a build without Sentry', async () => {
    const { session } = dependencies(new CodedError(CODES.IDENTITY_RESET_EMAIL_FAILED));

    await expect(requestResetLink({ session }, EMAIL)).resolves.toEqual({
      kind: 'error',
      errorId: 'comun.error_servidor',
    });
  });
});
