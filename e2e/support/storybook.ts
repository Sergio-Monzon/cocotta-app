import { join } from 'node:path';

/** The static build of Storybook, which `pnpm build:storybook` writes. */
export const STORYBOOK_DIR = join(
  import.meta.dirname,
  '..',
  '..',
  'apps',
  'web',
  'storybook-static',
);

// Not 6006, which `pnpm storybook` uses, so that both can run at the same time.
export const STORYBOOK_PORT = 6007;
export const STORYBOOK_URL = `http://127.0.0.1:${String(STORYBOOK_PORT)}`;
