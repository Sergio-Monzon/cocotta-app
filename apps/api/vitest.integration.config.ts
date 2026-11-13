import { configDefaults, defineConfig } from 'vitest/config';

import fastTests from './vitest.config.js';

// Tests against a real Postgres, started with Testcontainers. Kept out of `pnpm test` because they
// need Docker. Without Docker, `beforeAll` throws and the run fails: nothing here skips (ADR-0005).
export default defineConfig({
  ...fastTests,
  test: {
    ...fastTests.test,
    name: 'api-integration',
    include: ['test/integration/**/*.test.ts'],
    exclude: configDefaults.exclude,
    // The first run has to download the image.
    hookTimeout: 180_000,
    testTimeout: 60_000,
  },
});
