import createClient, { type Client } from 'openapi-fetch';

import type { paths } from './schema';

// `schema.d.ts` comes from `apps/api/openapi.json`. A path, a method or a field that the contract
// does not have does not compile. Regenerate it with `pnpm client:generate`.
export type ApiClient = Client<paths>;

export type HealthResponse =
  paths['/health']['get']['responses'][200]['content']['application/json'];

export function createApiClient(baseUrl: string): ApiClient {
  return createClient<paths>({ baseUrl });
}
