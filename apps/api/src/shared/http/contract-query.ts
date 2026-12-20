import {
  type ParameterDecoratorOptions,
  Query,
  StandardSchemaValidationPipe,
} from '@nestjs/common';

import { CodedError } from '../errors/coded-error.js';
import { CODES } from '../errors/codes.js';

/** As the pipe of `ContractBody`, and for the same reasons: a fixed code, and nothing of Zod. */
const CONTRACT_QUERY = new StandardSchemaValidationPipe({
  exceptionFactory: () => new CodedError(CODES.REQUEST_QUERY_INVALID),
});

/**
 * The query of the request, checked against `schema` and replaced by what the schema returns. One
 * that does not fit answers 400 `REQUEST_QUERY_INVALID` (D-ERRORBODY).
 */
export function ContractQuery(
  schema: NonNullable<ParameterDecoratorOptions['schema']>,
): ParameterDecorator {
  return Query({ schema, pipes: [CONTRACT_QUERY] });
}
