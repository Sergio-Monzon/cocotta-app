import { defineConfig, devices } from '@playwright/test';

import { STORYBOOK_DIR, STORYBOOK_PORT, STORYBOOK_URL } from './support/storybook';

// axe on every story of the static Storybook build, in the four themes (ADR-0009). No Compose: the
// stories are files, so a small static server is enough, and each test reads only its own page.
export default defineConfig({
  testDir: 'stories',
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: STORYBOOK_URL,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `node support/static-server.ts "${STORYBOOK_DIR}" ${String(STORYBOOK_PORT)}`,
    url: `${STORYBOOK_URL}/index.json`,
    reuseExistingServer: false,
    timeout: 30_000,
    // The server prints one line when it listens and a message when it fails, so its output is
    // shown: it says why the stories did not open, such as a port in use or a missing build.
    stdout: 'pipe',
    stderr: 'pipe',
  },
});
