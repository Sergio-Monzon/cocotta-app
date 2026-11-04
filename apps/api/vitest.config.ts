import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    // Compiles with SWC, as in the NestJS recipe, to emit the constructor types that NestJS reads
    // to inject dependencies. Vite 8's own transformer emits the same ones, so these tests do not
    // prove that SWC is needed (ADR-0005).
    swc.vite({ module: { type: 'es6' } }),
  ],
  ssr: {
    // Workspace packages resolve to their source, as in `tsc`, so no build is needed first
    // (ADR-0005). Node tests run in Vite's `ssr` environment, where `resolve.conditions` does not
    // apply.
    resolve: { conditions: ['@cocotta/source', 'import', 'default'] },
  },
  test: {
    include: ['test/**/*.test.ts'],
    // SWC reads `tsconfig.json`, and the key of this cache does not include it. Left on, a change
    // to the decorator options keeps serving the previous compilation, even after undoing it.
    fsModuleCache: false,
  },
});
