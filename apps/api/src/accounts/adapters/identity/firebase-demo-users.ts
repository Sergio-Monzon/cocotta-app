import type { Auth } from 'firebase-admin/auth';

import { CODES } from '../../../shared/errors/codes.js';
import type { DemoIdentityUsers, DemoUser } from '../../application/ports/demo-identity-users.js';
import { userError } from './firebase-identity-provider.js';

/** The operations of the Admin SDK that the demo users need. */
export type FirebaseDemoAuth = Pick<
  Auth,
  'getUser' | 'createUser' | 'updateUser' | 'revokeRefreshTokens'
>;

/**
 * The port of the demo users on the Admin SDK (T9). Each error of the SDK becomes a `CodedError` with
 * no cause, with the same translation as the adapter of the sign-up: the error of the SDK keeps the
 * request that failed, with the password (ADR-0011). No deadline, as for any operation that writes.
 */
export class FirebaseDemoUsers implements DemoIdentityUsers {
  constructor(private readonly auth: FirebaseDemoAuth) {}

  async exists(uid: string): Promise<boolean> {
    try {
      await this.auth.getUser(uid);
      return true;
    } catch (error) {
      const failure = userError(error);
      if (failure.code === CODES.IDENTITY_USER_NOT_FOUND) return false;
      throw failure;
    }
  }

  async create({ uid, email, password }: DemoUser): Promise<void> {
    try {
      await this.auth.createUser({ uid, email, password, emailVerified: true, disabled: false });
    } catch (error) {
      throw userError(error);
    }
  }

  async restore({ uid, email, password }: DemoUser): Promise<void> {
    try {
      await this.auth.updateUser(uid, { email, password, emailVerified: true, disabled: false });
    } catch (error) {
      throw userError(error);
    }
  }

  async setPassword(uid: string, password: string): Promise<void> {
    try {
      await this.auth.updateUser(uid, { password });
    } catch (error) {
      throw userError(error);
    }
  }

  async revokeSessions(uid: string): Promise<void> {
    try {
      await this.auth.revokeRefreshTokens(uid);
    } catch (error) {
      throw userError(error);
    }
  }
}
