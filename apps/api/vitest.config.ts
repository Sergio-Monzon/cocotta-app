import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  ssr: {
    // Workspace packages resolve to their source, as in `tsc`, so no build is needed first
    // (ADR-0005). Node tests run in Vite's `ssr` environment, where `resolve.conditions` does not
    // apply. Vitest also hands this list to Node as `--conditions`, so it must not name `import`:
    // that would make a CommonJS `require()` load the ES build of a dual package, and `pg` breaks.
    resolve: { conditions: ['@cocotta/source', 'node', 'development|production'] },
  },
  test: {
    name: 'api',
    include: ['test/**/*.test.ts'],
    // These need Docker, so they have their own run: `pnpm test:integration` (ADR-0005).
    exclude: [...configDefaults.exclude, 'test/integration/**'],
    // Vite's transformer reads `tsconfig.json` to emit the constructor types that NestJS injects
    // from (ADR-0005), and the key of this cache does not include that file. Left on, a change to
    // the decorator options keeps serving the previous compilation, even after undoing it.
    fsModuleCache: false,
  },
});
