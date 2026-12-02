import type { AliasViolation } from '@cocotta/domain';

import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';

/**
 * The code of each rule of the alias that the domain checks, rules 1 to 4 of ADR-0013 § 2, for the
 * sign-up and the change of alias alike. Rule 5, «not available», is `ALIAS_UNAVAILABLE`, which
 * only the table of keys can answer.
 */
export function aliasError(violation: AliasViolation): CodedError {
  switch (violation) {
    case 'invalid_characters':
      return new CodedError(CODES.ALIAS_INVALID_CHARACTERS);
    case 'too_short':
      return new CodedError(CODES.ALIAS_TOO_SHORT);
    case 'too_long':
      return new CodedError(CODES.ALIAS_TOO_LONG);
    case 'misplaced_dot':
      return new CodedError(CODES.ALIAS_MISPLACED_DOT);
    case 'reserved':
      return new CodedError(CODES.ALIAS_RESERVED);
  }
}
