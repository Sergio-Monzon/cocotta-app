// What Ajustes asks of the API (G2 § 15, c10 and c12): the account, with `GET /me`, and the zone of
// the device, with `PATCH /me`. The answer of onboarding goes through `saveOnboardingAnswer`, as 17a
// saves it. Every function resolves and never rejects: the screen says what failed with the texts
// of the catalog, and a bug, an answer outside the contract, goes to Sentry with its code alone.
import { meResponseSchema, type MeResponse } from '@cocotta/contracts';

import type { ApiClient } from '../../shared/api/client';
import { CodedError } from '../../shared/errors/coded-error';
import { CODES } from '../../shared/errors/codes';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import type { SaveFailureId } from '../onboarding/onboarding';
import { zoneName } from '../sign-up/device-zone';

/** The language of the catalog, which names a zone and writes a day. */
const LANGUAGE = 'es-ES';

export type AccountOutcome =
  | { readonly ok: true; readonly account: MeResponse }
  | { readonly ok: false; readonly errorId: SaveFailureId };

interface Dependencies {
  /** The client of the page, which signs each request with the token of the session. */
  readonly client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  readonly reportError?: ReportHandledError | undefined;
}

/** What a request of the client gives, whether it succeeded or not. */
interface Reply {
  readonly response: Response;
  readonly data?: unknown;
}

const failed = (errorId: SaveFailureId): AccountOutcome => ({ ok: false, errorId });

/**
 * The account in the answer of the API. The client reads a success as JSON: a `SyntaxError` means
 * that its body was something else, a bug. Anything else is a request that never got an answer, the
 * network. Any error answer is a failure on our side, and a 401 also ends the session, so c15 takes
 * the place of the screen (ADR-0011).
 */
async function accountOf(
  call: Promise<Reply>,
  reportError?: ReportHandledError,
): Promise<AccountOutcome> {
  const reply = await call.catch((failure: unknown): 'unreadable' | 'unanswered' =>
    failure instanceof SyntaxError ? 'unreadable' : 'unanswered',
  );
  if (reply === 'unanswered') return failed('comun.sin_conexion');
  if (reply === 'unreadable') {
    reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
    return failed('comun.error_servidor');
  }
  if (!reply.response.ok) return failed('comun.error_servidor');
  const account = meResponseSchema.safeParse(reply.data);
  if (!account.success) {
    reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
    return failed('comun.error_servidor');
  }
  return { ok: true, account: account.data };
}

/** Reads the account of whoever is signed in. */
export function loadAccount({ client, reportError }: Dependencies): Promise<AccountOutcome> {
  return accountOf(client.GET('/me'), reportError);
}

/**
 * Asks for the zone of the device. The API keeps it as the change that waits for the next local day
 * (D-TZ), or drops the change that waited if it is the zone in force; the answer is the account.
 */
export function saveTimeZone(
  { client, reportError }: Dependencies,
  timeZone: string,
): Promise<AccountOutcome> {
  return accountOf(client.PATCH('/me', { body: { timeZone } }), reportError);
}

/** A zone as the catalog shows it, `ajustes.zona.valor`: its IANA identifier and its name. */
export interface NamedZone {
  readonly id: string;
  readonly name: string;
}

/**
 * The zone named as `deviceZone()` names the one of the device: the name that `Intl` gives it in
 * Spanish, or its identifier when `Intl` cannot name it.
 */
export function namedZone(id: string): NamedZone {
  return { id, name: zoneName(id) };
}

/**
 * The identifier of a zone as the browser itself writes it, so that two names of one zone, such as
 * Asia/Kolkata and Asia/Calcutta, compare as equal. A zone that the browser does not know stays as
 * it is.
 */
function canonicalZone(id: string): string {
  try {
    return new Intl.DateTimeFormat(LANGUAGE, { timeZone: id }).resolvedOptions().timeZone;
  } catch {
    return id;
  }
}

/**
 * Whether Ajustes offers «Usar la de este dispositivo» (D-TZPICK): when the zone of the device is
 * not the one the account is going to have, which is its pending change if it has one, and the
 * zone in force if not. Sending the zone in force while a change waits drops that change.
 */
export function offersDeviceZone(
  device: string,
  account: Pick<MeResponse, 'timeZone' | 'pendingTimeZone'>,
): boolean {
  const destination = account.pendingTimeZone?.timeZone ?? account.timeZone;
  return canonicalZone(device) !== canonicalZone(destination);
}

/**
 * A day of the calendar, `YYYY-MM-DD`, in the zone of the account, as the `Date` that the catalog's
 * `{fecha, date, long}` writes: at noon in this browser, so that the day written is never another
 * one, whatever the zone of the browser.
 */
export function dayOf(isoDate: string): Date {
  const [year = 0, month = 1, day = 1] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}
