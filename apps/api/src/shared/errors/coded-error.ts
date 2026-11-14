// The errors that our own code throws (ADR-0006, D-SENTRY). The text of an error never reaches
// Sentry, because no filter is complete against a health datum written in free text. A coded error
// sends a fixed code instead, such as `RECIPE_NOT_FOUND`, which names what failed and says nothing
// about whom it failed for. The API and the web keep the same copy of this file, and a test of the
// web checks that the two stay identical.

/** UPPER_SNAKE_CASE: a capital letter, then capitals and digits, in words joined by one underscore. */
const CODE = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/;

/** Long enough for a name, too short to carry a sentence. */
const MAX_CODE_LENGTH = 64;

function isCode(code: unknown): code is string {
  return typeof code === 'string' && code.length <= MAX_CODE_LENGTH && CODE.test(code);
}

/** Refuses anything but a code, without repeating it: what was refused may be a value. */
function checked(code: string): string {
  if (!isCode(code)) {
    throw new TypeError(
      'A CodedError takes a fixed code in UPPER_SNAKE_CASE, with no data in it (ADR-0006).',
    );
  }
  return code;
}

/**
 * An error with a fixed code, which is also all of its message. Write the code as a literal: never
 * build it from a value, such as an id, an alias or an allergen. The cause, if any, stays with the
 * error for the logs, and its text does not reach Sentry either.
 */
export class CodedError extends Error {
  override name = 'CodedError';
  readonly code: string;

  constructor(code: string, options?: ErrorOptions) {
    super(checked(code), options);
    this.code = code;
  }
}

/**
 * The code that Sentry may receive for `error`: only that of a coded error, checked again in case it
 * was replaced after the error was built. Anything else, also a text that looks like a code, has none.
 */
export function codeOf(error: unknown): string | undefined {
  return error instanceof CodedError && isCode(error.code) ? error.code : undefined;
}
