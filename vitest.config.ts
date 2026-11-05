import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Each project keeps its own config. `coverage` only counts in a root config, so the domain's
    // 100 % applies when it runs on its own, in `pnpm test:domain`, and not here (ADR-0005).
    projects: [
      'packages/domain',
      'packages/tokens',
      'apps/api',
      'apps/web',
      // The Claude Code hook that refuses to skip the Git hooks. Plain scripts, with no config.
      { test: { name: 'claude-hooks', include: ['.claude/hooks/**/*.test.mjs'] } },
    ],
  },
});
