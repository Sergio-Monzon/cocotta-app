import { defineConfig, devices } from '@playwright/test';

import { WEB_URL } from './support/environment';

// Runs against the Compose environment, which `pnpm test:e2e` brings up first (ADR-0005).
export default defineConfig({
  testDir: 'tests',
  globalSetup: './global-setup.ts',
  // Some tests stop a Compose service that every other test needs, so the tests run one at a time.
  workers: 1,
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  // Generous on purpose. The page gives the API 15 s before it shows the failure, and starting a
  // stopped service again takes a few seconds more.
  timeout: 60_000,
  expect: { timeout: 20_000 },
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: WEB_URL,
    trace: 'retain-on-failure',
  },
});
