import { CodedError } from './coded-error.js';

/**
 * A refusal that the same request gets past later (D-RATELIMIT, ADR-0017). Besides its code, it carries
 * in how many seconds, which the API answers as HTTP's `Retry-After`: a number that says nothing about
 * the person. Write the code from `CODES`, as for any `CodedError`.
 */
export class RetryLaterError extends CodedError {
  /** Whole seconds, at least one: `Retry-After` takes no fractions. */
  readonly seconds: number;

  constructor(code: string, seconds: number) {
    super(code);
    this.seconds = Math.max(1, Math.ceil(seconds));
  }
}
