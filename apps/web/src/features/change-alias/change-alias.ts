// Changing the alias (G2 § 15, c11; ADR-0011, `PATCH /me/alias`). The web checks the rules of the
// domain first, to give each error in its field, as c4 does; then the API changes it, and its
// refusals are read from their `code`, never from their body (D-ERRORBODY). Every function resolves
// and never rejects: the screen says what failed with the texts of the catalog, and a bug, an answer
// outside the contract, goes to Sentry with its code alone.
import { meResponseSchema } from '@cocotta/contracts';
import { parseAlias } from '@cocotta/domain';

import { apiErrorCode } from '../../shared/api/api-error-code';
import type { ApiClient } from '../../shared/api/client';
import { CodedError } from '../../shared/errors/coded-error';
import { CODES } from '../../shared/errors/codes';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import type { SaveFailureId } from '../onboarding/onboarding';
import { loadAccount } from '../settings/settings';
import { ALIAS_ERRORS, ALIAS_REFUSALS, type AliasFieldErrorId } from '../sign-up/sign-up';

export type { AliasFieldErrorId };

/** Why the alias was not changed, when no rule of the field is to blame. */
export type ChangeAliasFailure =
  | { readonly id: SaveFailureId | 'alias.cambiar.protegido' }
  /** The 30 days have not passed: `firstAllowedOn`, `YYYY-MM-DD`, is the first day that it can. */
  | { readonly id: 'alias.cambiar.espera'; readonly firstAllowedOn: string };

export type ChangeAliasOutcome =
  /** The alias is changed, or was the one of the account already: `alias` is as the API stored it. */
  | { readonly kind: 'changed'; readonly alias: string }
  | { readonly kind: 'field-error'; readonly errorId: AliasFieldErrorId }
  | { readonly kind: 'error'; readonly failure: ChangeAliasFailure };

interface Dependencies {
  /** The client of the page, which signs each request with the token of the session. */
  readonly client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  readonly reportError?: ReportHandledError | undefined;
}

const failed = (failure: ChangeAliasFailure): ChangeAliasOutcome => ({ kind: 'error', failure });

/**
 * The day from which the alias can change again, which the 409 does not carry: `GET /me` does
 * (ADR-0011). If it cannot be read, the failure of that read; if the account says that it can change
 * today, there is no day to name, and it is a failure on our side.
 */
async function waitingDay(dependencies: Dependencies): Promise<ChangeAliasOutcome> {
  const account = await loadAccount(dependencies);
  if (!account.ok) return failed({ id: account.errorId });
  const { allowed, firstAllowedOn } = account.account.aliasChange;
  return allowed
    ? failed({ id: 'comun.error_servidor' })
    : failed({ id: 'alias.cambiar.espera', firstAllowedOn });
}

/**
 * Changes the alias of whoever is signed in. The rules of the domain go first, each to its field,
 * without sending anything. A request that never got an answer is the network; a success that is
 * not JSON or does not fit the contract is a bug, and so is a body that the API found invalid, since
 * the field never lets one through. Any other refusal is a failure on our side, and a 401 also ends
 * the session, so c15 takes the place of the screen (ADR-0011).
 */
export async function changeAlias(
  dependencies: Dependencies,
  alias: string,
): Promise<ChangeAliasOutcome> {
  const { client, reportError } = dependencies;
  const rule = parseAlias(alias);
  if (!rule.ok) return { kind: 'field-error', errorId: ALIAS_ERRORS[rule.violation] };

  // The client reads a success as JSON: a `SyntaxError` means that its body was something else, a
  // bug. Anything else is a request that never got an answer.
  const reply = await client
    .PATCH('/me/alias', { body: { alias } })
    .catch((failure: unknown): 'unreadable' | 'unanswered' =>
      failure instanceof SyntaxError ? 'unreadable' : 'unanswered',
    );
  if (reply === 'unanswered') return failed({ id: 'comun.sin_conexion' });
  if (reply === 'unreadable') {
    reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
    return failed({ id: 'comun.error_servidor' });
  }
  if (reply.response.ok) {
    const account = meResponseSchema.safeParse(reply.data);
    if (account.success) return { kind: 'changed', alias: account.data.alias };
    reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
    return failed({ id: 'comun.error_servidor' });
  }

  const code = apiErrorCode(reply.error);
  if (Object.hasOwn(ALIAS_REFUSALS, code)) {
    return { kind: 'field-error', errorId: ALIAS_REFUSALS[code as keyof typeof ALIAS_REFUSALS] };
  }
  if (code === 'ALIAS_CHANGE_TOO_SOON') return waitingDay(dependencies);
  if (code === 'ACCOUNT_PROTECTED') return failed({ id: 'alias.cambiar.protegido' });
  if (code === 'REQUEST_BODY_INVALID') reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
  return failed({ id: 'comun.error_servidor' });
}
