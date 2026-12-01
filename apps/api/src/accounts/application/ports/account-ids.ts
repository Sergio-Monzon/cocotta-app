// The id of a new account, which the API generates and Identity Platform reuses as its uid
// (ADR-0011), so that the row and the user are created with the same one.

/** Identifies the port before NestJS, which cannot see an interface at run time (ADR-0004). */
export const ACCOUNT_IDS = Symbol('ACCOUNT_IDS');

export interface AccountIds {
  /** An id that no account has had: from 1 to 128 characters, as `createUser` takes it. */
  next(): string;
}
