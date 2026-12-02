// The passwords that the script of T9 draws for the private demo accounts outside the emulator (D3).
// The use case checks each one against the policy, and a test chooses them here.

export interface PasswordSource {
  /** A new random password, from a cryptographically secure source. */
  next(): string;
}
