import { Body, type ParameterDecoratorOptions, StandardSchemaValidationPipe } from '@nestjs/common';

import { CodedError } from '../errors/coded-error.js';
import { CODES } from '../errors/codes.js';

/**
 * Checks a body against the schema of its contract, and refuses one that does not fit with 400
 * `REQUEST_BODY_INVALID` and nothing else (D-ERRORBODY). The pipe of NestJS would answer with the
 * messages of Zod, which name the fields and the rules; none of them would carry a value today, but
 * an answer with a fixed code cannot carry one tomorrow either. The issues are dropped, so neither
 * the answer, the logs nor Sentry ever see them.
 */
const CONTRACT_BODY = new StandardSchemaValidationPipe({
  exceptionFactory: () => new CodedError(CODES.REQUEST_BODY_INVALID),
});

/**
 * The body of the request, checked against `schema` and replaced by what the schema returns. The
 * OpenAPI document describes the body from the same schema.
 */
export function ContractBody(
  schema: NonNullable<ParameterDecoratorOptions['schema']>,
): ParameterDecorator {
  return Body({ schema, pipes: [CONTRACT_BODY] });
}
