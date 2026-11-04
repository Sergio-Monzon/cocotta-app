import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      // `skipFull: false` keeps the table in every run. Vitest hides fully covered files when it
      // detects an AI agent, and this table is the evidence that the gate read every file.
      reporter: [['text', { skipFull: false }]],
      // Without `include`, only files imported by a test count, and an untested file would
      // pass unnoticed (ADR-0005).
      include: ['src/**/*.ts'],
      // Tests and test data live in `test/`, outside `include`. The only other exclusion allowed
      // by ADR-0005 is an `index.ts` that only re-exports, because it holds no rules.
      exclude: ['src/index.ts'],
      thresholds: { 100: true },
    },
  },
});
