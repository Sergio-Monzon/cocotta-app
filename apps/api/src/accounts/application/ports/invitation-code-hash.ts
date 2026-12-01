// The hash with which an invitation is found (ADR-0011). The table keeps only the SHA-256 of the
// canonical form of the code, as UTF-8, and the domain has no hash function (ADR-0004), so the use
// case asks for it here.

/** Identifies the port before NestJS, which cannot see an interface at run time (ADR-0004). */
export const INVITATION_CODE_HASH = Symbol('INVITATION_CODE_HASH');

export interface InvitationCodeHash {
  /** The 32 bytes of the SHA-256 of `code`, which is the canonical form of `parseInvitationCode`. */
  of(code: string): Uint8Array;
}
