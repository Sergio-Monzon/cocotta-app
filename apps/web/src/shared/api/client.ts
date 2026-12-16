import createClient, { type Client } from 'openapi-fetch';

import type { ApiSession } from '../session/session';
import type { paths } from './schema';
import { sessionMiddleware } from './session-middleware';

// `schema.d.ts` comes from `apps/api/openapi.json`. A path, a method or a field that the contract
// does not have does not compile. Regenerate it with `pnpm client:generate`.
export type ApiClient = Client<paths>;

export type HealthResponse =
  paths['/health']['get']['responses'][200]['content']['application/json'];

/**
 * The client of the API at `baseUrl`. With the session of the page, each request carries the ID
 * token of the person signed in, and a 401 to it ends their session (ADR-0011). Without one, as in
 * the tests of the status of the API, no request carries a token.
 */
export function createApiClient(baseUrl: string, session?: ApiSession): ApiClient {
  const client = createClient<paths>({ baseUrl });
  if (session !== undefined) client.use(sessionMiddleware(baseUrl, session));
  return client;
}
