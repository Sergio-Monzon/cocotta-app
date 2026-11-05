import { mkdir, writeFile } from 'node:fs/promises';

import { buildTokens } from './build-tokens.ts';

const { css, surfaceColors } = await buildTokens();

const dist = new URL('../dist/', import.meta.url);
await mkdir(dist, { recursive: true });
await writeFile(new URL('tokens.css', dist), css);
await writeFile(
  new URL('surface-colors.json', dist),
  `${JSON.stringify(surfaceColors, null, 2)}\n`,
);
