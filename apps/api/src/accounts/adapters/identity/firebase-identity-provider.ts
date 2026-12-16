import type { Auth } from 'firebase-admin/auth';

import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type {
  IdentityProvider,
  NewIdentityUser,
  VerifiedIdentity,
  VerifyIdTokenOptions,
} from '../../application/ports/identity-provider.js';

// The port on Identity Platform, through the Firebase Admin SDK (ADR-0003, ADR-0011). Each error of
// the SDK becomes a `CodedError` with no cause, because the error of the SDK keeps the request that
// failed, password and email included: seen with `firebase-admin` 14.5.1 when the email already has
// an account and when the provider does not answer (D-SIGNUPPASS). The codes are those of 14.5.1.

/** The operations of the Admin SDK that the adapter uses: the four of the port, and `getUser`. */
export type FirebaseAuth = Pick<
  Auth,
  'verifyIdToken' | 'createUser' | 'deleteUser' | 'revokeRefreshTokens' | 'getUser'
>;

/** What `checkConnection` asks for: every account has a UUID as its uid, so no user has this one. */
const PROBE_UID = 'cocotta-startup-probe';
// 3 tries, 1 s apart, of 10 s at most: 32 s, far from the 240 s that Cloud Run gives a container to
// listen. Alone, the SDK waits 25 s per request and retries a timeout 4 times.
const PROBE_ATTEMPTS = 3;
const PROBE_RETRY_DELAY_MS = 1000;
const PROBE_TIMEOUT_MS = 10_000;

// D-VERIFYDEADLINE: the same deadline as each try of the check above. It leaves room for the SDK's
// own retries of a 503 from Google, about 7 s, and stops a request for the keys that Google accepts
// and never answers, which has no deadline of its own in 14.5.1 (ADR-0011).
const VERIFY_TIMEOUT_MS = 10_000;

/**
 * `work`, or a rejection with `noAnswer` once `ms` have passed. The SDK cannot cancel a request, so
 * the work goes on in the background, and however it ends later is ignored: `Promise.race` has
 * already handled it, so it never becomes an unhandled rejection either.
 */
async function withinDeadline<T>(work: Promise<T>, ms: number, noAnswer: CodedError): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => (timer = setTimeout(reject, ms, noAnswer))),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/** The code of an error of the Admin SDK, such as `auth/user-not-found`, or `''` with none. */
function firebaseCodeOf(error: unknown): string {
  if (typeof error !== 'object' || error === null || !('code' in error)) return '';
  return typeof error.code === 'string' ? error.code : '';
}

/** What any operation can meet: a provider that does not answer, or a refusal with no code here. */
function providerError(code: string): CodedError {
  switch (code) {
    case 'app/network-error':
    case 'app/network-timeout':
      return new CodedError(CODES.IDENTITY_PROVIDER_UNAVAILABLE);
    default:
      return new CodedError(CODES.IDENTITY_PROVIDER_FAILED);
  }
}

// To check a signature, the SDK needs the public keys of Google, and fetches them when its copy has
// expired. `firebase-admin` 14.5.1 reports a failure to fetch them with the code of a bad token,
// `auth/argument-error`, and only the start of the message tells the two apart (ADR-0011):
// `verifyJwtSignature` (`lib/utils/jwt.js`) and `mapJwtErrorToAuthError`
// (`lib/auth/token-verifier.js`) keep nothing else of the failure. It starts with one of these:
// - the request got no answer: the words of `HttpClient` (`lib/utils/api-request.js`), whose code,
//   `app/network-error` or `app/network-timeout`, is lost on the way;
// - Google answered something other than its keys, such as a 5xx: those of `UrlKeyFetcher`.
// A text about the token never starts so, also when it quotes a claim, so no client can turn its
// token into a 503. Tests through the SDK pin both texts.
const KEY_FETCH_FAILURES = [
  'Error while making request: ',
  'Error fetching public keys for Google certs: ',
];

function isKeyFetchFailure(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return KEY_FETCH_FAILURES.some((start) => error.message.startsWith(start));
}

/**
 * What the SDK throws, with no code, on a token whose payload is not a JSON object, which anyone
 * can send: a `SyntaxError` while decoding it, or a `TypeError` while reading its claims (14.5.1).
 * Any other error with no code is not something a token causes, so it stays a failure for Sentry.
 */
function isMalformedToken(error: unknown, code: string): boolean {
  return code === '' && (error instanceof SyntaxError || error instanceof TypeError);
}

function tokenError(error: unknown): CodedError {
  const code = firebaseCodeOf(error);
  if (isMalformedToken(error, code)) return new CodedError(CODES.IDENTITY_TOKEN_INVALID);
  switch (code) {
    // Malformed, badly signed, or with the audience or the issuer of another project; or no keys.
    case 'auth/argument-error':
      return isKeyFetchFailure(error)
        ? new CodedError(CODES.IDENTITY_PROVIDER_UNAVAILABLE)
        : new CodedError(CODES.IDENTITY_TOKEN_INVALID);
    case 'auth/id-token-expired':
      return new CodedError(CODES.IDENTITY_TOKEN_EXPIRED);
    // Only when the SDK asks about the user: with `checkRevoked`, and always with the emulator.
    case 'auth/id-token-revoked':
    case 'auth/user-disabled':
    case 'auth/user-not-found':
      return new CodedError(CODES.IDENTITY_TOKEN_REVOKED);
    default:
      return providerError(code);
  }
}

/** Also for the demo users of T9 (`firebase-demo-users.ts`), which meet the same refusals. */
export function userError(error: unknown): CodedError {
  const code = firebaseCodeOf(error);
  switch (code) {
    case 'auth/email-already-exists':
      return new CodedError(CODES.IDENTITY_EMAIL_EXISTS);
    // Only `createUser` takes a uid to create. The SDK resends a creation whose answer was lost, and
    // the resend meets the user that the first request created (D-SIGNUPORPHAN).
    case 'auth/uid-already-exists':
      return new CodedError(CODES.IDENTITY_UID_EXISTS);
    case 'auth/user-not-found':
      return new CodedError(CODES.IDENTITY_USER_NOT_FOUND);
    default:
      return providerError(code);
  }
}

export interface FirebaseIdentityOptions {
  /** How long a verification may take: 10 s (D-VERIFYDEADLINE). Only a test shortens it. */
  verifyTimeoutMs?: number;
}

export class FirebaseIdentityProvider implements IdentityProvider {
  private readonly verifyTimeoutMs: number;

  constructor(
    private readonly auth: FirebaseAuth,
    { verifyTimeoutMs = VERIFY_TIMEOUT_MS }: FirebaseIdentityOptions = {},
  ) {
    this.verifyTimeoutMs = verifyTimeoutMs;
  }

  /**
   * Cut at 10 s with `IDENTITY_PROVIDER_UNAVAILABLE`, a 503 that reaches Sentry (D-VERIFYDEADLINE).
   * With `checkRevoked`, the SDK also asks for the user (`getUser`) inside this same call, so the
   * deadline covers both requests. An abandoned verification only reads: it fetches the public keys
   * of Google, and maybe the user, and changes nothing anywhere, so letting it end in the background
   * is harmless.
   */
  async verifyIdToken(
    idToken: string,
    { checkRevoked = false }: VerifyIdTokenOptions = {},
  ): Promise<VerifiedIdentity> {
    const noAnswer = new CodedError(CODES.IDENTITY_PROVIDER_UNAVAILABLE);
    try {
      const token = await withinDeadline(
        this.auth.verifyIdToken(idToken, checkRevoked),
        this.verifyTimeoutMs,
        noAnswer,
      );
      return {
        uid: token.uid,
        emailVerified: token.email_verified === true,
        signedInAt: new Date(token.auth_time * 1000),
      };
    } catch (error) {
      throw error === noAnswer ? noAnswer : tokenError(error);
    }
  }

  async createUser({ uid, email, password }: NewIdentityUser): Promise<string> {
    try {
      const user = await this.auth.createUser({ uid, email, password });
      return user.uid;
    } catch (error) {
      throw userError(error);
    }
  }

  async deleteUser(uid: string): Promise<void> {
    try {
      await this.auth.deleteUser(uid);
    } catch (error) {
      throw userError(error);
    }
  }

  async revokeRefreshTokens(uid: string): Promise<void> {
    try {
      await this.auth.revokeRefreshTokens(uid);
    } catch (error) {
      throw userError(error);
    }
  }

  /**
   * Proves the project, the credentials and the network at once, before the API listens (ADR-0011):
   * any answer about the probe user will do. Only a request with no answer is tried again. Not in
   * the port, because no use case needs it.
   */
  async checkConnection(): Promise<void> {
    for (let attempt = 1; ; attempt += 1) {
      const noAnswer = new CodedError(CODES.IDENTITY_PROVIDER_UNAVAILABLE);
      try {
        await withinDeadline(this.auth.getUser(PROBE_UID), PROBE_TIMEOUT_MS, noAnswer);
        return;
      } catch (error) {
        const failure = error === noAnswer ? noAnswer : userError(error);
        if (failure.code === CODES.IDENTITY_USER_NOT_FOUND) return;
        if (failure.code !== noAnswer.code || attempt === PROBE_ATTEMPTS) throw failure;
      }
      await new Promise((resolve) => setTimeout(resolve, PROBE_RETRY_DELAY_MS));
    }
  }
}
