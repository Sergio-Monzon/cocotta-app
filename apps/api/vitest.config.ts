import { defineConfig } from 'vitest/config';

export default defineConfig({
  ssr: {
    // Workspace packages resolve to their source, as in `tsc`, so no build is needed first
    // (ADR-0005). Node tests run in Vite's `ssr` environment, where `resolve.conditions` does not
    // apply.
    resolve: { conditions: ['@cocotta/source', 'import', 'default'] },
  },
  test: {
    include: ['test/**/*.test.ts'],
    // Vite's transformer reads `tsconfig.json` to emit the constructor types that NestJS injects
    // from (ADR-0005), and the key of this cache does not include that file. Left on, a change to
    // the decorator options keeps serving the previous compilation, even after undoing it.
    fsModuleCache: false,
  },
});
