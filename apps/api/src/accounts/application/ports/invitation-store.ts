// Where the script of the PO keeps a new invitation (D-INVITECODE, ADR-0011, T9). Only what the
// table holds: the hash of the code and its instants, never the code.

/** A new invitation, as the table `invitations` keeps it. */
export interface NewInvitation {
  /** The 32 bytes of the SHA-256 of the canonical code (`InvitationCodeHash`). */
  codeHash: Uint8Array;
  createdAt: Date;
  /** The first instant at which the code no longer works: 336 hours later. */
  expiresAt: Date;
}

export interface InvitationStore {
  insert(invitation: NewInvitation): Promise<void>;
}
