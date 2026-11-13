import { defaultClientConditions } from 'vite';
import { defineConfig } from 'vitest/config';

// Separate from `vite.config.ts`, which needs the compiled tokens: `pnpm test` builds nothing first.
export default defineConfig({
  resolve: {
    // Workspace packages resolve to their source, as in `tsc` and in the build (ADR-0005).
    conditions: ['@cocotta/source', ...defaultClientConditions],
  },
  test: {
    name: 'web',
    environment: 'jsdom',
    include: ['test/**/*.test.{ts,tsx}'],
    setupFiles: ['test/setup.ts'],
  },
});
