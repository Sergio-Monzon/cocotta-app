import { describe, expect, it, vi } from 'vitest';

import { checkResetLink, saveNewPassword } from '../../../src/features/email-action/new-password';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import type { SessionActions } from '../../../src/shared/session/session';

const CODE = 'oob-code-sentinel-5a4b3c';
const EMAIL = 'marta.garcia@example.com';
const PASSWORD = 'tomate azul lunes cuchara';

/** The session of the page, as c9 uses it, with what Identity Platform answers each time. */
function dependencies({ check, confirm }: { check?: Error; confirm?: Error } = {}) {
  const session = {
    checkPasswordResetCode: vi.fn<SessionActions['checkPasswordResetCode']>(() =>
      check === undefined ? Promise.resolve(EMAIL) : Promise.reject(check),
    ),
    confirmPasswordReset: vi.fn<SessionActions['confirmPasswordReset']>(() =>
      confirm === undefined ? Promise.resolve() : Promise.reject(confirm),
    ),
  };
  return { session, reportError: vi.fn<ReportHandledError>() };
}

/** Everything that the reported error carries, as text, own properties and cause included. */
function reported(reportError: ReturnType<typeof dependencies>['reportError']): string {
  const [error] = reportError.mock.calls[0] ?? [];
  return JSON.stringify(error, Object.getOwnPropertyNames(error));
}

// G2 § 15, c9: on arrival, the code of the link is checked with Identity Platform, without using it,
// which gives the email of its account (ADR-0011).
describe('checkResetLink', () => {
  it('checks the code, and gives the email of its account', async () => {
    const deps = dependencies();

    await expect(checkResetLink(deps, CODE)).resolves.toEqual({ kind: 'valid', email: EMAIL });

    expect(deps.session.checkPasswordResetCode).toHaveBeenCalledExactlyOnceWith(CODE);
    expect(deps.session.confirmPasswordReset).not.toHaveBeenCalled();
  });

  // AUTH-2: a code used, expired or never issued gives the same error state.
  it('gives the error state to a link that no longer serves, and reports nothing', async () => {
    const deps = dependencies({ check: new CodedError(CODES.IDENTITY_ACTION_CODE_REJECTED) });

    await expect(checkResetLink(deps, CODE)).resolves.toEqual({ kind: 'unusable' });

    expect(deps.reportError).not.toHaveBeenCalled();
  });

  it.each([CODES.IDENTITY_NETWORK_FAILED, CODES.IDENTITY_SDK_UNAVAILABLE])(
    'gives %s the error without connection',
    async (code) => {
      const deps = dependencies({ check: new CodedError(code) });

      await expect(checkResetLink(deps, CODE)).resolves.toEqual({
        kind: 'error',
        errorId: 'comun.sin_conexion',
      });

      expect(deps.reportError).not.toHaveBeenCalled();
    },
  );

  // The session reported the SDK that refused to start; the throttle is no bug.
  it.each([CODES.IDENTITY_SDK_START_FAILED, CODES.IDENTITY_RESET_THROTTLED])(
    'gives %s the error of the server, and reports nothing',
    async (code) => {
      const deps = dependencies({ check: new CodedError(code) });

      await expect(checkResetLink(deps, CODE)).resolves.toEqual({
        kind: 'error',
        errorId: 'comun.error_servidor',
      });

      expect(deps.reportError).not.toHaveBeenCalled();
    },
  );

  it('reports anything else with its code alone, never with the code of the link', async () => {
    const deps = dependencies({ check: new Error(`It broke on ${CODE} for ${EMAIL}`) });

    await expect(checkResetLink(deps, CODE)).resolves.toEqual({
      kind: 'error',
      errorId: 'comun.error_servidor',
    });

    expect(deps.reportError).toHaveBeenCalledOnce();
    expect(reported(deps.reportError)).toContain(CODES.IDENTITY_PASSWORD_RESET_FAILED);
    expect(reported(deps.reportError)).not.toContain(CODE);
    expect(reported(deps.reportError)).not.toContain(EMAIL);
  });
});

// G2 § 15, c9, and ADR-0011: the web checks the new password with the rule of the domain before it
// sends it, because Identity Platform only checks the length (D-PASSWORD15) and no words
// (D-PASSWORDWORDS). The alias is unknown on c9, so the rule gets the email of the link alone.
describe('saveNewPassword', () => {
  const request = { code: CODE, email: EMAIL, password: PASSWORD };

  it('sets the password with the code of the link once the rule lets it through', async () => {
    const deps = dependencies();

    await expect(saveNewPassword(deps, request)).resolves.toEqual({ kind: 'saved' });

    expect(deps.session.confirmPasswordReset).toHaveBeenCalledExactlyOnceWith(CODE, PASSWORD);
  });

  // D-PASSWORD15: code points, so an emoji is one, and 15 is enough.
  it.each([
    ['14 characters', 'catorce letras'],
    ['nothing', ''],
  ])('puts a password of %s in its field, and sends nothing', async (_case, password) => {
    const deps = dependencies();

    await expect(saveNewPassword(deps, { ...request, password })).resolves.toEqual({
      kind: 'field-error',
      errorId: 'cuenta.contrasena.error.corta',
    });

    expect(deps.session.confirmPasswordReset).not.toHaveBeenCalled();
  });

  it('lets through 15 code points, as 14 letters and an emoji', async () => {
    const deps = dependencies();

    await expect(
      saveNewPassword(deps, { ...request, password: 'catorce letras🍅' }),
    ).resolves.toEqual({
      kind: 'saved',
    });
  });

  // D-PASSWORDWORDS: «cocotta» and the part of the email before its «@», with capitals or without.
  it.each([
    ['«cocotta»', 'mi receta de Cocotta favorita'],
    ['the email of the link', 'la clave de MARTA.GARCIA ya'],
  ])('puts a password with %s in its field, and sends nothing', async (_case, password) => {
    const deps = dependencies();

    await expect(saveNewPassword(deps, { ...request, password })).resolves.toEqual({
      kind: 'field-error',
      errorId: 'cuenta.contrasena.error.contexto',
    });

    expect(deps.session.confirmPasswordReset).not.toHaveBeenCalled();
  });

  // The field stops at 4,096 characters (D-FIELDLIMIT), so this only comes from outside the screen:
  // it is never sent, and G2 has no text for it.
  it('sends nothing longer than the policy, and gives the error of the server', async () => {
    const deps = dependencies();

    await expect(
      saveNewPassword(deps, { ...request, password: 'a'.repeat(4097) }),
    ).resolves.toEqual({ kind: 'error', errorId: 'comun.error_servidor' });

    expect(deps.session.confirmPasswordReset).not.toHaveBeenCalled();
    expect(deps.reportError).not.toHaveBeenCalled();
  });

  // G2 § 15, c9: the code was used or expired while the screen was open.
  it('gives the error state to a link that no longer serves, never the error of the server', async () => {
    const deps = dependencies({ confirm: new CodedError(CODES.IDENTITY_ACTION_CODE_REJECTED) });

    await expect(saveNewPassword(deps, request)).resolves.toEqual({ kind: 'unusable' });

    expect(deps.reportError).not.toHaveBeenCalled();
  });

  // The policy of Identity Platform is the length alone (D-PASSWORD15).
  it('puts a password that the policy of Identity Platform refuses in its field', async () => {
    const deps = dependencies({ confirm: new CodedError(CODES.IDENTITY_PASSWORD_REJECTED) });

    await expect(saveNewPassword(deps, request)).resolves.toEqual({
      kind: 'field-error',
      errorId: 'cuenta.contrasena.error.corta',
    });
  });

  it('gives the error without connection, as on c1', async () => {
    const deps = dependencies({ confirm: new CodedError(CODES.IDENTITY_NETWORK_FAILED) });

    await expect(saveNewPassword(deps, request)).resolves.toEqual({
      kind: 'error',
      errorId: 'comun.sin_conexion',
    });
  });

  it('reports anything else with its code alone, with neither the password nor the code', async () => {
    const deps = dependencies({ confirm: new Error(`It broke on ${CODE} with ${PASSWORD}`) });

    await expect(saveNewPassword(deps, request)).resolves.toEqual({
      kind: 'error',
      errorId: 'comun.error_servidor',
    });

    expect(reported(deps.reportError)).toContain(CODES.IDENTITY_PASSWORD_RESET_FAILED);
    expect(reported(deps.reportError)).not.toContain(PASSWORD);
    expect(reported(deps.reportError)).not.toContain(CODE);
  });

  it('works without a reporter too, as in a build without Sentry', async () => {
    const { session } = dependencies({ confirm: new Error('It broke') });

    await expect(saveNewPassword({ session }, request)).resolves.toEqual({
      kind: 'error',
      errorId: 'comun.error_servidor',
    });
  });
});
