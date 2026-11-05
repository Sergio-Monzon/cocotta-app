// Fails if the committed OpenAPI document differs from the code: `pnpm openapi:check`.
//
// The web client comes from that file, so a stale document would break the web without anyone
// noticing, or hide a change to the API from review.
import { readFile } from 'node:fs/promises';

import { AppModule } from '../../app.module.js';
import { createOpenApiDocument, OPENAPI_FILE, renderOpenApiDocument } from './openapi-document.js';

const expected = renderOpenApiDocument(await createOpenApiDocument(AppModule));
const committed = await readFile(OPENAPI_FILE, 'utf8');

if (committed === expected) {
  console.log('The OpenAPI document is up to date.');
} else {
  console.error('apps/api/openapi.json is out of date. Run `pnpm openapi:generate` and commit it.');
  process.exitCode = 1;
}
