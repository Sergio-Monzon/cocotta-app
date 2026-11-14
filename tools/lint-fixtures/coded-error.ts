// Linted by `lint:control` as if it were API code, and again as web code: the code of a
// `CodedError` is written as a literal, so that no value can reach Sentry inside it (ADR-0006).
import { CodedError } from '../shared/errors/coded-error.js';

const RECIPE_NOT_FOUND = 'RECIPE_NOT_FOUND';

export function fail(alias: string, allergen: string, code: string) {
  return [
    new CodedError(RECIPE_NOT_FOUND), // lint-control: no-restricted-syntax
    new CodedError(code), // lint-control: no-restricted-syntax
    new CodedError(`NO_RECIPE_FOR_${alias}`), // lint-control: no-restricted-syntax
    new CodedError('NO_RECIPE_WITHOUT_' + allergen), // lint-control: no-restricted-syntax
    new CodedError(`RECIPE_NOT_FOUND`), // lint-control: no-restricted-syntax
    // A literal, with or without a cause, is what the rule asks for.
    new CodedError('RECIPE_NOT_FOUND'),
    new CodedError('RECIPE_NOT_SAVED', { cause: new Error('connection refused') }),
  ];
}
