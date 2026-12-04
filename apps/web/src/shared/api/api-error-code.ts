import { apiErrorSchema, type ApiErrorCode } from '@cocotta/contracts';

import { CODES } from '../errors/codes';

/** The code of an error answer of the API, or `API_ERROR_STATUS` when it has none that we know. */
export type ApiErrorReading = ApiErrorCode | typeof CODES.API_ERROR_STATUS;

/**
 * The code of an error answer, from its body as openapi-fetch gives it in `error`: parsed as JSON
 * when it is, and as its text otherwise, or `undefined` when it is empty. The screens choose their
 * text from the catalog by this code (D-ERRORBODY). A body outside the contract `ApiError`, such as
 * the 404 of NestJS, a page that is not JSON, an empty body or a code that this build does not know
 * yet, gives `API_ERROR_STATUS`: an error status with nothing more to say.
 */
export function apiErrorCode(body: unknown): ApiErrorReading {
  const answer = apiErrorSchema.safeParse(body);
  return answer.success ? answer.data.code : CODES.API_ERROR_STATUS;
}
