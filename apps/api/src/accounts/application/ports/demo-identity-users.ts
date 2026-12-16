// The users of the demo accounts in Identity Platform, for the script of T9. The sign-up has its
// own port, `IdentityProvider`, which never creates a verified email: a demo account has a
// fictitious one, which nobody can verify, so the script creates it verified (D3).

/** A demo user: the uid of its account, its email and the password to set. */
export interface DemoUser {
  uid: string;
  email: string;
  /** Passed on to Identity Platform, and never kept or logged (D-SIGNUPPASS). */
  password: string;
}

export interface DemoIdentityUsers {
  exists(uid: string): Promise<boolean>;
  /** Creates the user with its uid, its email already verified, and enabled. */
  create(user: DemoUser): Promise<void>;
  /**
   * Sets the email and the password back, and the user as verified and enabled, at once: what a
   * visitor of the README account may have changed (D2).
   */
  restore(user: DemoUser): Promise<void>;
  setPassword(uid: string, password: string): Promise<void>;
  /** Ends every session of the user, as `IdentityProvider.revokeRefreshTokens` does. */
  revokeSessions(uid: string): Promise<void>;
}
