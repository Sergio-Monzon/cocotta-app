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

/** The four operations of the Admin SDK that the adapter uses. */
export type FirebaseAuth = Pick<
  Auth,
  'verifyIdToken' | 'createUser' | 'deleteUser' | 'revokeRefreshTokens'
>;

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

function tokenError(error: unknown): CodedError {
  const code = firebaseCodeOf(error);
  switch (code) {
    // Malformed, badly signed, or with the audience or the issuer of another project.
    case 'auth/argument-error':
      return new CodedError(CODES.IDENTITY_TOKEN_INVALID);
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

function userError(error: unknown): CodedError {
  const code = firebaseCodeOf(error);
  switch (code) {
    case 'auth/email-already-exists':
      return new CodedError(CODES.IDENTITY_EMAIL_EXISTS);
    case 'auth/user-not-found':
      return new CodedError(CODES.IDENTITY_USER_NOT_FOUND);
    default:
      return providerError(code);
  }
}

export class FirebaseIdentityProvider implements IdentityProvider {
  constructor(private readonly auth: FirebaseAuth) {}

  async verifyIdToken(
    idToken: string,
    { checkRevoked = false }: VerifyIdTokenOptions = {},
  ): Promise<VerifiedIdentity> {
    try {
      const token = await this.auth.verifyIdToken(idToken, checkRevoked);
      return {
        uid: token.uid,
        emailVerified: token.email_verified === true,
        signedInAt: new Date(token.auth_time * 1000),
      };
    } catch (error) {
      throw tokenError(error);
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
}
