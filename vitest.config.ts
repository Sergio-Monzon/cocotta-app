import { defineConfig } from 'vitest/config';

// Two ways to run this file (ADR-0005):
// - `pnpm test`: the fast projects, with no Docker and no coverage.
// - `pnpm test:coverage`, which is `vitest run --mode coverage`: the same projects plus the
//   integration tests, which need Docker, measured against the global thresholds.
// `coverage` only counts in a root config, so the domain's 100 % applies when it runs on its own, in
// `pnpm test:domain`, and nothing here can loosen it.
export default defineConfig(({ mode }) => ({
  test: {
    projects: [
      'packages/domain',
      'packages/tokens',
      'apps/api',
      'apps/web',
      // The Claude Code hook that refuses to skip the Git hooks. Plain scripts, with no config.
      { test: { name: 'claude-hooks', include: ['.claude/hooks/**/*.test.mjs'] } },
      // The checks behind the quality gates (`tools/`). Plain scripts too.
      { test: { name: 'tools', include: ['tools/test/**/*.test.mjs'] } },
      ...(mode === 'coverage' ? ['apps/api/vitest.integration.config.ts'] : []),
    ],
    coverage: {
      enabled: mode === 'coverage',
      provider: 'v8',
      // `skipFull: false` keeps every file in the table, also when Vitest detects an AI agent.
      reporter: [['text', { skipFull: false }]],
      // The source of the apps and packages, not their builds. Without `include`, a file that no
      // test imports would not count.
      include: ['apps/*/src/**/*.{ts,tsx}', 'packages/*/src/**/*.ts'],
      // Each exclusion and its reason is also listed in ADR-0005.
      exclude: [
        // Type declarations hold no code that runs. One of them, the web client's types, is also
        // generated from `openapi.json` and checked byte for byte by `pnpm client:check`.
        '**/*.d.ts',
        // Stories show each component and its states in Storybook, and axe checks them in a
        // browser. Vitest never runs them: what a component does is tested with Testing Library in
        // `apps/web/test/shared/ui`, and those tests are what counts.
        '**/*.stories.tsx',
        // Entry points: they only start the app or a command, and what they start is tested. They
        // run for real elsewhere: Compose starts the API, the web, the seeds and the demo accounts,
        // the web image compiles the tokens, and CI runs `pnpm openapi:check` on every push. The PO
        // runs the invitation script, whose command the integration tests run against Postgres. `instrument.ts`
        // only hands the environment to `startSentry`, which has its own tests.
        'apps/api/src/main.ts',
        'apps/api/src/instrument.ts',
        // `main.tsx` finds the root element and renders the app with `rootOptions`, both tested.
        // Its one condition, whether to load Sentry, has to sit next to its `import()` so that the
        // build can drop it: the build resolves it from `buildDefines`, which is tested too, and the
        // e2e tests run the page from the Compose build.
        'apps/web/src/main.tsx',
        'apps/api/src/shared/database/seed.ts',
        'apps/api/src/accounts/adapters/cli/create-invitation.ts',
        'apps/api/src/accounts/adapters/cli/demo-accounts.ts',
        'apps/api/src/shared/openapi/generate.ts',
        'apps/api/src/shared/openapi/check.ts',
        'packages/tokens/src/cli.ts',
      ],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 70 },
    },
  },
}));
