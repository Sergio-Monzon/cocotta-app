// Writes the OpenAPI document: `pnpm openapi:generate`. Like `main.ts`, this only wires pieces.
import { writeFile } from 'node:fs/promises';

import {
  createOpenApiDocument,
  documentedApi,
  OPENAPI_FILE,
  renderOpenApiDocument,
} from './openapi-document.js';

await writeFile(OPENAPI_FILE, renderOpenApiDocument(await createOpenApiDocument(documentedApi())));
console.log(`Written: ${OPENAPI_FILE}`);
