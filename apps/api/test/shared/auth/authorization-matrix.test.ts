import { readFile } from 'node:fs/promises';

import { describe, expect, it } from 'vitest';

import { AUTHORIZATION_MATRIX } from '../../../src/shared/auth/authorization-matrix.js';
import { OPENAPI_FILE } from '../../../src/shared/openapi/openapi-document.js';

// The methods that OpenAPI 3.0 can give a path. Anything else in a path item is not an operation.
const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];

/** Each operation of the committed document, as `METHOD /path`. */
async function operationsOfTheDocument(): Promise<string[]> {
  const document = JSON.parse(await readFile(OPENAPI_FILE, 'utf8')) as {
    paths: Record<string, Record<string, unknown>>;
  };
  return Object.entries(document.paths).flatMap(([path, item]) =>
    Object.keys(item)
      .filter((key) => METHODS.includes(key))
      .map((method) => `${method.toUpperCase()} ${path}`),
  );
}

const operationsOfTheMatrix = (): string[] =>
  AUTHORIZATION_MATRIX.map(({ method, path }) => `${method} ${path}`);

// The matrix says who may call each endpoint (Plan del TFM, «Autorización»). It is the list that the
// PO reads and reviews, so every endpoint of `apps/api/openapi.json`, the document that the web
// client comes from, has to be in it, and nothing else.
describe('The authorization matrix', () => {
  it('names every operation of openapi.json, and no other', async () => {
    const documented = await operationsOfTheDocument();

    expect([...operationsOfTheMatrix()].sort()).toEqual([...documented].sort());
  });

  it('names each operation once', () => {
    const operations = operationsOfTheMatrix();

    expect(new Set(operations).size).toBe(operations.length);
  });
});
