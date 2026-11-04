// Writes the OpenAPI document: `pnpm openapi:generate`. Like `main.ts`, this only wires pieces.
import { writeFile } from 'node:fs/promises';

import { AppModule } from '../../app.module.js';
import { createOpenApiDocument, OPENAPI_FILE, renderOpenApiDocument } from './openapi-document.js';

await writeFile(OPENAPI_FILE, renderOpenApiDocument(await createOpenApiDocument(AppModule)));
console.log(`Written: ${OPENAPI_FILE}`);
