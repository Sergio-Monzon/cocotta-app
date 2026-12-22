import { apiErrorSchema } from '@cocotta/contracts';
import type { OpenAPIObject } from '@nestjs/swagger';

import type { Access } from '../auth/access.js';
import type { AuthorizationEntry } from '../auth/authorization-matrix.js';

type PathItem = OpenAPIObject['paths'][string];
type Operation = NonNullable<PathItem['get']>;

/** The methods that OpenAPI 3.0 can give a path. */
const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'] as const;

/** The name of the bearer token in the document: the ID token of Identity Platform (ADR-0011). */
const BEARER = 'bearer';

/**
 * The body of an error answer, `ApiError`, which `withAuthorization` declares below. A route
 * documents its own error answers with it, as in `@ApiConflictResponse({ schema: API_ERROR })`.
 */
export const API_ERROR = { $ref: '#/components/schemas/ApiError' };

/** What any route but `/health` can answer to whoever sends too much (D-RATELIMIT, ADR-0017). */
const TOO_FAST: GuardAnswer = {
  description:
    'Too many requests in a minute from this account or this address (REQUESTS_TOO_FAST). ' +
    '`Retry-After` says in how many seconds to try again.',
  content: { 'application/json': { schema: API_ERROR } },
};

/** An error answer of the guard, with the body of the contract. */
interface GuardAnswer {
  description: string;
  content: { 'application/json': { schema: typeof API_ERROR } };
}

function guardAnswer(description: string): GuardAnswer {
  return { description, content: { 'application/json': { schema: API_ERROR } } };
}

/** What the guard can answer before the handler of a route with `access` runs. */
function guardAnswers(access: Exclude<Access, 'public'>): Record<string, GuardAnswer> {
  const noSession =
    'No session that the API accepts: no bearer token, one that Identity Platform does not ' +
    'accept, or no account here with its uid.';
  const unverified = 'The account has not verified its email yet (D-PASSWORD)';
  return {
    401: guardAnswer(
      access === 'fresh-session' || access === 'recent-sign-in'
        ? `${noSession} Here Identity Platform is also asked whether the session was revoked, ` +
            'and a revoked one is refused too (D-FRESHSESSION).'
        : noSession,
    ),
    ...(access === 'signed-in'
      ? {}
      : {
          403: guardAnswer(
            access === 'recent-sign-in'
              ? `${unverified}, or its last sign-in was more than 5 minutes ago ` +
                  '(SIGN_IN_NOT_RECENT, D-DELETERECENT).'
              : `${unverified}.`,
          ),
        }),
    503: guardAnswer('Identity Platform did not answer, so the token could not be verified.'),
  };
}

/**
 * Adds the answers of the guard to those of an operation. A status that the route already documents,
 * as the 403 of `PATCH /me/alias` (D-READMEALIAS), keeps the route's reason and gains the guard's:
 * either can be the one that answers.
 */
function addGuardAnswers(
  responses: Operation['responses'],
  guard: Record<string, GuardAnswer>,
): void {
  for (const [status, answer] of Object.entries(guard)) {
    const own = responses[status];
    // After «Or», the guard's reason goes on in lowercase, unless it starts with a name of two
    // capitalized words, as «Identity Platform», which keeps its capitals.
    const reason = /^[A-Z]\w*\s+[A-Z]/.test(answer.description)
      ? answer.description
      : answer.description.charAt(0).toLowerCase() + answer.description.slice(1);
    responses[status] =
      own !== undefined && 'description' in own
        ? { ...answer, description: `${own.description} Or ${reason}` }
        : answer;
  }
}

/**
 * Writes the authorization matrix into the document: the bearer token and the body of an error, and
 * for each operation, whether it needs the token and what the guard can answer. An operation that
 * is not in the matrix stops the generation, naming it: nobody has decided who may call it.
 */
export function withAuthorization(
  document: OpenAPIObject,
  matrix: readonly AuthorizationEntry[],
): OpenAPIObject {
  const accessOf = new Map(matrix.map(({ method, path, access }) => [`${method} ${path}`, access]));

  for (const [path, item] of Object.entries(document.paths)) {
    for (const method of METHODS) {
      const operation = item[method];
      if (operation === undefined) continue;
      const name = `${method.toUpperCase()} ${path}`;
      const access = accessOf.get(name);
      if (access === undefined) {
        // An error of the build, for whoever adds the route, like one of configuration: it names the
        // route, which is code, not data (ADR-0006).
        throw new Error(
          `${name} is not in the authorization matrix ` +
            '(apps/api/src/shared/auth/authorization-matrix.ts). Add it with what it asks for.',
        );
      }
      if (access === 'public') {
        operation.security = [];
      } else {
        operation.security = [{ [BEARER]: [] }];
        addGuardAnswers(operation.responses, guardAnswers(access));
      }
      // Google asks `/health` to know whether the API is up, so it is never refused (ADR-0017).
      if (path !== '/health') addGuardAnswers(operation.responses, { 429: TOO_FAST });
    }
  }

  document.components = {
    ...document.components,
    schemas: {
      ...document.components?.schemas,
      ApiError: apiErrorSchema['~standard'].jsonSchema.output({ target: 'openapi-3.0' }),
    },
    securitySchemes: { [BEARER]: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
  };
  return document;
}
