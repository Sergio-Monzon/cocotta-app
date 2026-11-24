// Linted by `lint:control` as if it were API code, and again as web code: the code of a
// `CodedError` comes from the frozen `CODES` of its app, so that it is written once and no value
// can reach Sentry inside it (ADR-0006, ADR-0008).
import { CodedError } from '../shared/errors/coded-error.js';
import { CODES } from '../shared/errors/codes.js';

const RECIPE_NOT_FOUND = 'RECIPE_NOT_FOUND';
const OTHER_CODES = { RECIPE_NOT_FOUND: 'RECIPE_NOT_FOUND' } as const;

export function fail(alias: string, allergen: string, code: string, name: keyof typeof CODES) {
  return [
    new CodedError(RECIPE_NOT_FOUND), // lint-control: no-restricted-syntax
    new CodedError(code), // lint-control: no-restricted-syntax
    new CodedError(`NO_RECIPE_FOR_${alias}`), // lint-control: no-restricted-syntax
    new CodedError('NO_RECIPE_WITHOUT_' + allergen), // lint-control: no-restricted-syntax
    new CodedError(`RECIPE_NOT_FOUND`), // lint-control: no-restricted-syntax
    // A literal is refused too: it would be a second place where the code is written.
    new CodedError('RECIPE_NOT_FOUND'), // lint-control: no-restricted-syntax
    new CodedError(CODES['RECIPE_NOT_FOUND']), // lint-control: no-restricted-syntax
    new CodedError(CODES[name]), // lint-control: no-restricted-syntax
    new CodedError(OTHER_CODES.RECIPE_NOT_FOUND), // lint-control: no-restricted-syntax
    new CodedError(CODES?.RECIPE_NOT_FOUND), // lint-control: no-restricted-syntax
    // A member of CODES named in the code, with or without a cause, is what the rule asks for.
    new CodedError(CODES.RECIPE_NOT_FOUND),
    new CodedError(CODES.RECIPE_NOT_SAVED, { cause: new Error('connection refused') }),
  ];
}
