// Creating an account with an invitation (G2 § 15, c4 to c6, and «El recorrido»; ADR-0011). The web
// checks the rules of the domain first, to give each error in its field; then the API creates the
// account (`POST /accounts`), and the web signs in with what the person wrote and asks Identity
// Platform for the first verification email, which c7 never sends. The text of each refusal comes
// from the `code` of the answer, never from its body (D-ERRORBODY).
import {
  checkPassword,
  parseAlias,
  parseEmail,
  parseInvitationCode,
  type AliasViolation,
  type PasswordViolation,
} from '@cocotta/domain';

import { apiErrorCode, type ApiErrorReading } from '../../shared/api/api-error-code';
import type { ApiClient } from '../../shared/api/client';
import { CodedError } from '../../shared/errors/coded-error';
import { CODES } from '../../shared/errors/codes';
import type { MessageId } from '../../shared/i18n/message-ids';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import type { SessionActions } from '../../shared/session/session';
import type { AccessibilitySync } from '../accessibility-sync/accessibility-sync';

/** The fields of c4, in the order of the screen (G2 § 15, c4). */
export const SIGN_UP_FIELDS = ['code', 'email', 'password', 'alias'] as const;

export type SignUpField = (typeof SIGN_UP_FIELDS)[number];

/**
 * What the person wrote on c4, read from the form when it is sent. The password goes from there to
 * the API and the SDK, and nothing keeps it, writes it or reports it (D-SIGNUPPASS).
 */
export type SignUpForm = Readonly<Record<SignUpField, string>>;

/** The errors of the form of c4 (c5 and c6), above «Crear la cuenta». */
export type SignUpErrorId = Extract<
  MessageId,
  'comun.sin_conexion' | 'comun.error_servidor' | 'alta.error.ocupado'
>;

/** The errors of a field of c4: the code, the address, the password and the alias, each its own. */
export type SignUpFieldErrorId = Extract<
  MessageId,
  | `alta.codigo.error.${string}`
  | `alta.correo.error.${string}`
  | `cuenta.correo.error.${string}`
  | `cuenta.contrasena.error.${string}`
  | `alias.error.${string}`
>;

/** The errors of the alias, in c4 and in c11 (`features/change-alias/`): each rule of ADR-0013 its own. */
export type AliasFieldErrorId = Extract<MessageId, `alias.error.${string}`>;

/** The error of each field of c4, when the rules or the answer gave it one (c5 and c6). */
export type SignUpFieldErrors = Partial<Record<SignUpField, SignUpFieldErrorId>>;

export type SignUpOutcome =
  /** The account exists and is signed in: c7 is next. */
  | { readonly kind: 'created' }
  /** The account exists, but signing in failed: the person signs in on c1 (D-SIGNUPAFTER201). */
  | { readonly kind: 'created-signed-out' }
  | { readonly kind: 'field-errors'; readonly errors: SignUpFieldErrors }
  | {
      readonly kind: 'error';
      readonly errorId: SignUpErrorId;
      /**
       * The request got no answer, which may have been lost after the API created the account
       * (D-SIGNUPLOSTRESPONSE): the screen tells the next send.
       */
      readonly answerLost?: true;
    };

/** What the screen knows of its earlier sends. */
export interface SignUpHistory {
  /** An earlier send of this screen got no answer from the API (D-SIGNUPLOSTRESPONSE). */
  readonly afterLostAnswer?: boolean;
}

interface SignUpDependencies {
  readonly session: Pick<SessionActions, 'signIn' | 'sendEmailVerification'>;
  /** The client of the page. Nobody is signed in on c4, so the sign-up carries no token. */
  readonly client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  readonly reportError?: ReportHandledError | undefined;
  /**
   * The choices of ACC-1 with the account: a new one has none, so it adopts those of the device
   * (D-ACCSYNC), once it is signed in.
   */
  readonly accessibility?: Pick<AccessibilitySync, 'signedIn'> | undefined;
}

const CREATED: SignUpOutcome = { kind: 'created' };
const CREATED_SIGNED_OUT: SignUpOutcome = { kind: 'created-signed-out' };
const failed = (errorId: SignUpErrorId): SignUpOutcome => ({ kind: 'error', errorId });

/** The error of the field for each way in which the rule of the alias refuses it (ADR-0013). */
export const ALIAS_ERRORS: Readonly<Record<AliasViolation, AliasFieldErrorId>> = {
  invalid_characters: 'alias.error.caracteres',
  too_short: 'alias.error.corto',
  too_long: 'alias.error.largo',
  misplaced_dot: 'alias.error.puntos',
  reserved: 'alias.error.reservado',
};

/**
 * The error of the alias for each refusal of the API that is about the alias, from the rules to the
 * key that is taken (ADR-0011). c4 and c11 (`features/change-alias/`) read the same answers.
 */
export const ALIAS_REFUSALS = {
  ALIAS_INVALID_CHARACTERS: 'alias.error.caracteres',
  ALIAS_TOO_SHORT: 'alias.error.corto',
  ALIAS_TOO_LONG: 'alias.error.largo',
  ALIAS_MISPLACED_DOT: 'alias.error.puntos',
  ALIAS_RESERVED: 'alias.error.reservado',
  ALIAS_UNAVAILABLE: 'alias.error.no_disponible',
} as const satisfies Partial<Record<ApiErrorReading, AliasFieldErrorId>>;

/** The error of the field for each way in which the rule refuses a password (D-PASSWORDWORDS). */
const PASSWORD_ERRORS: Readonly<Record<PasswordViolation, SignUpFieldErrorId | undefined>> = {
  too_short: 'cuenta.contrasena.error.corta',
  contains_context: 'cuenta.contrasena.error.contexto',
  // The field stops at the maximum (D-PASSWORDCAP), so the person never gets here, and G2 has no
  // text for it. A password that does is not sent.
  too_long: undefined,
};

/**
 * The rules of the domain that the API checks too, each one on its own field, so that every error
 * shows at once. The password takes the alias and the email of the same form as its words, as the
 * API does (D-PASSWORDWORDS). `undefined` when the form can be sent; a password past its maximum,
 * which has no text, is never sent either.
 */
function ruleErrors({ code, email, password, alias }: SignUpForm): SignUpOutcome | undefined {
  const errors: SignUpFieldErrors = {};
  if (!parseInvitationCode(code).ok) errors.code = 'alta.codigo.error.no_valido';
  if (!parseEmail(email).ok) errors.email = 'cuenta.correo.error.formato';
  const passwordRule = checkPassword(password, { alias, email });
  const passwordError = passwordRule.ok ? undefined : PASSWORD_ERRORS[passwordRule.violation];
  if (passwordError !== undefined) errors.password = passwordError;
  const aliasRule = parseAlias(alias);
  if (!aliasRule.ok) errors.alias = ALIAS_ERRORS[aliasRule.violation];

  if (Object.keys(errors).length > 0) return { kind: 'field-errors', errors };
  return passwordRule.ok ? undefined : failed('comun.error_servidor');
}

/** The error of each field for each refusal of the sign-up (ADR-0011, «Las respuestas del alta»). */
const FIELD_REFUSALS: Partial<Readonly<Record<ApiErrorReading, SignUpFieldErrors>>> = {
  INVITATION_CODE_INVALID: { code: 'alta.codigo.error.no_valido' },
  INVITATION_USED: { code: 'alta.codigo.error.usado' },
  INVITATION_SPENT: { code: 'alta.codigo.error.agotado' },
  INVITATION_EXPIRED: { code: 'alta.codigo.error.caducado' },
  EMAIL_INVALID: { email: 'cuenta.correo.error.formato' },
  IDENTITY_EMAIL_EXISTS: { email: 'alta.correo.error.no_disponible' },
  // D-CODEATTEMPTS: the third sign-up with an email that already has an account spends the code, so
  // one code says both, each in its field (G2 § 15, c6).
  IDENTITY_EMAIL_EXISTS_INVITATION_SPENT: {
    code: 'alta.codigo.error.agotado',
    email: 'alta.correo.error.no_disponible',
  },
  PASSWORD_TOO_SHORT: { password: 'cuenta.contrasena.error.corta' },
  PASSWORD_CONTAINS_CONTEXT: { password: 'cuenta.contrasena.error.contexto' },
  ALIAS_INVALID_CHARACTERS: { alias: ALIAS_REFUSALS.ALIAS_INVALID_CHARACTERS },
  ALIAS_TOO_SHORT: { alias: ALIAS_REFUSALS.ALIAS_TOO_SHORT },
  ALIAS_TOO_LONG: { alias: ALIAS_REFUSALS.ALIAS_TOO_LONG },
  ALIAS_MISPLACED_DOT: { alias: ALIAS_REFUSALS.ALIAS_MISPLACED_DOT },
  ALIAS_RESERVED: { alias: ALIAS_REFUSALS.ALIAS_RESERVED },
  ALIAS_UNAVAILABLE: { alias: ALIAS_REFUSALS.ALIAS_UNAVAILABLE },
};

/**
 * Refusals that no field can fix, because the web wrote them and not the person: a body outside the
 * contract, a zone of the device that the API does not know (D-TZ), or a password longer than the
 * field lets through. Each one is a bug to report.
 */
const UNFIXABLE_REFUSALS: ReadonlySet<ApiErrorReading> = new Set<ApiErrorReading>([
  'REQUEST_BODY_INVALID',
  'TIME_ZONE_INVALID',
  'PASSWORD_TOO_LONG',
]);

/**
 * The refusals that a send which created the account explains, after its answer was lost
 * (D-SIGNUPLOSTRESPONSE; ADR-0011, «Las respuestas del alta»). The API spends the code before it
 * reserves the alias and creates the user, so the same code answers `INVITATION_USED`; with
 * another code, the same alias answers `ALIAS_UNAVAILABLE`, and another alias with the same email,
 * `IDENTITY_EMAIL_EXISTS`, or its combined code on the third try. `INVITATION_SPENT` is not one:
 * a used code answers `INVITATION_USED` first, so only other emails with an account spend it.
 */
const LOST_SUCCESS_REFUSALS: ReadonlySet<ApiErrorReading> = new Set<ApiErrorReading>([
  'INVITATION_USED',
  'IDENTITY_EMAIL_EXISTS',
  'IDENTITY_EMAIL_EXISTS_INVITATION_SPENT',
  'ALIAS_UNAVAILABLE',
]);

/** What c4 shows for an error answer of the sign-up. */
function refusal(body: unknown, reportError?: ReportHandledError): SignUpOutcome {
  const code = apiErrorCode(body);
  const errors = FIELD_REFUSALS[code];
  if (errors !== undefined) return { kind: 'field-errors', errors };
  // D-SIGNUPBUSY and D-SIGNUPBUSYTEXT: two sign-ups at once already, and later can work.
  if (code === 'SIGNUP_BUSY') return failed('alta.error.ocupado');
  if (UNFIXABLE_REFUSALS.has(code)) reportError?.(new CodedError(CODES.SIGN_UP_REQUEST_REFUSED));
  // Identity Platform did not answer (503), a 500 that the API already reported with its code, or
  // any status with nothing more to say: the state of the API, which is not reported.
  return failed('comun.error_servidor');
}

/**
 * Reports a failure to sign in once the account exists, when it is a bug: neither the network, an
 * SDK that never arrived, the throttle (D-BRUTE) nor an SDK that the session already reported when it
 * started is one. A new account should not meet its credentials refused.
 */
function reportSignInFailure(failure: unknown, reportError?: ReportHandledError): void {
  if (failure instanceof CodedError) {
    switch (failure.code) {
      case CODES.IDENTITY_NETWORK_FAILED:
      case CODES.IDENTITY_SDK_UNAVAILABLE:
      case CODES.IDENTITY_SDK_START_FAILED:
      case CODES.IDENTITY_SIGN_IN_THROTTLED:
        return;
    }
  }
  reportError?.(new CodedError(CODES.IDENTITY_SIGN_IN_FAILED));
}

/**
 * Asks Identity Platform for the first verification email. c7 offers «Reenviar el correo» whatever
 * happened here, so the person goes on to c7 even if it failed (D-SIGNUPAFTER201), and a failure
 * only reports what is a bug, as c7 does: neither the throttle, the network nor a session that ended
 * meanwhile is one.
 */
async function sendFirstEmail(
  session: SignUpDependencies['session'],
  reportError?: ReportHandledError,
): Promise<void> {
  try {
    await session.sendEmailVerification();
  } catch (failure) {
    if (failure instanceof CodedError) {
      switch (failure.code) {
        case CODES.IDENTITY_VERIFICATION_THROTTLED:
        case CODES.IDENTITY_NETWORK_FAILED:
        case CODES.IDENTITY_SESSION_ENDED:
        case CODES.IDENTITY_SDK_UNAVAILABLE:
        case CODES.IDENTITY_SDK_START_FAILED:
          return;
      }
    }
    reportError?.(new CodedError(CODES.IDENTITY_VERIFICATION_FAILED));
  }
}

/**
 * After a lost answer, a refusal that its success explains: signs in with what is written now. If it
 * can, the account was the person's, and it goes on as after a 201, with the first email unless the
 * address is already verified. If Identity Platform refuses, or throttles, the refusal stands as it
 * would without a lost answer. If the sign-in gets no answer either, nothing is known yet: c4 says
 * that there is no connection, and the next send tries again.
 */
async function recoverLostSuccess(
  { session, reportError, accessibility }: SignUpDependencies,
  form: SignUpForm,
  refused: SignUpOutcome,
): Promise<SignUpOutcome> {
  let person: { emailVerified: boolean };
  try {
    person = await session.signIn(form.email, form.password);
  } catch (failure) {
    if (failure instanceof CodedError) {
      switch (failure.code) {
        case CODES.IDENTITY_NETWORK_FAILED:
        case CODES.IDENTITY_SDK_UNAVAILABLE:
          return failed('comun.sin_conexion');
        // The expected answer when the account is someone else's, and the throttle (D-BRUTE), or
        // an SDK that the session already reported when it started.
        case CODES.IDENTITY_CREDENTIALS_REJECTED:
        case CODES.IDENTITY_SIGN_IN_THROTTLED:
        case CODES.IDENTITY_SDK_START_FAILED:
          return refused;
      }
    }
    reportError?.(new CodedError(CODES.IDENTITY_SIGN_IN_FAILED));
    return refused;
  }
  accessibility?.signedIn(null);
  if (!person.emailVerified) await sendFirstEmail(session, reportError);
  return CREATED;
}

/**
 * Creates the account with what the person wrote and the zone of the device, signs it in and asks
 * for its first verification email. Resolves with what c4 shows, and never rejects.
 *
 * After the 201 the account exists and its code is spent, so nothing sends it again
 * (D-SIGNUPAFTER201): the person is `created` once the session is open, even if the first email
 * failed, and `created-signed-out` if signing in failed, to sign in on c1.
 */
export async function createAccount(
  { session, client, reportError, accessibility }: SignUpDependencies,
  form: SignUpForm,
  timeZone: string,
  { afterLostAnswer = false }: SignUpHistory = {},
): Promise<SignUpOutcome> {
  const broken = ruleErrors(form);
  if (broken !== undefined) return broken;

  // The client reads a success as JSON: a `SyntaxError` means that its body was something else, a
  // bug. Anything else is a request that never got an answer.
  const answer = await client
    .POST('/accounts', {
      body: {
        invitationCode: form.code,
        email: form.email,
        password: form.password,
        alias: form.alias,
        timeZone,
      },
    })
    .catch((failure: unknown): 'unreadable' | 'unanswered' =>
      failure instanceof SyntaxError ? 'unreadable' : 'unanswered',
    );
  if (answer === 'unanswered') {
    return { kind: 'error', errorId: 'comun.sin_conexion', answerLost: true };
  }
  if (answer === 'unreadable') {
    reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
    return failed('comun.error_servidor');
  }
  if (!answer.response.ok) {
    const refused = refusal(answer.error, reportError);
    // D-SIGNUPLOSTRESPONSE: never a new `POST`, only a sign-in with what is written now.
    return afterLostAnswer && LOST_SUCCESS_REFUSALS.has(apiErrorCode(answer.error))
      ? recoverLostSuccess({ session, client, reportError, accessibility }, form, refused)
      : refused;
  }

  // ADR-0011: after the 201, the web signs in with that email and that password.
  try {
    await session.signIn(form.email, form.password);
  } catch (failure) {
    reportSignInFailure(failure, reportError);
    return CREATED_SIGNED_OUT;
  }
  accessibility?.signedIn(null);
  await sendFirstEmail(session, reportError);
  return CREATED;
}
