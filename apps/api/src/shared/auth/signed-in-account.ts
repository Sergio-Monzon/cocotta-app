// The account that sent a request, as the global guard found it (ADR-0011). Plain TypeScript, with
// no NestJS, so that the use cases of every module can receive it.

/** Who sent the request: the account of a valid token, whose row exists here. */
export interface SignedInAccount {
  /** The id of the account, the uid of its token (ADR-0011). Decides what belongs to whom. */
  id: string;
  /** What the token says. `GET /me` tells the web, and every other route asks for `true`. */
  emailVerified: boolean;
  /** When the person last typed the password. Deleting the account asks for a recent one (T13). */
  signedInAt: Date;
}

// Keyed by the request object itself, so that nothing is added to it and the entry goes away with it.
const accounts = new WeakMap<object, SignedInAccount>();

/** Called by the guard once it has let the request through. */
export function rememberAccount(request: object, account: SignedInAccount): void {
  accounts.set(request, account);
}

/** The account that the guard found for `request`, or `undefined` on a public route. */
export function accountOf(request: object): SignedInAccount | undefined {
  return accounts.get(request);
}
