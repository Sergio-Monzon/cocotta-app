import react from '@vitejs/plugin-react';
import { defaultClientConditions, defineConfig } from 'vite';

// Only what a story needs from the app's build: React, and workspace packages resolved to their
// source (ADR-0005). The tokens are read compiled, so `pnpm storybook` builds them first.
export default defineConfig({
  plugins: [react()],
  resolve: {
    conditions: ['@cocotta/source', ...defaultClientConditions],
  },
});
