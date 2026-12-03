// Chance, for what the scripts of T9 draw: the bytes of an invitation code. The domain never draws
// it (ADR-0004), and a test chooses the bytes here.

export interface RandomBytes {
  /** `length` bytes from a cryptographically secure source. */
  next(length: number): Uint8Array;
}
