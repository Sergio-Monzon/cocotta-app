import { readSentryConfig, type SentryEnv } from '../shared/observability/sentry-config.ts';

// Only `vite.config.ts` imports this file, so it runs when the web is built and never reaches the
// bundle. It lives in `src` to be linted and measured like the rest of the app. Its import names the
// `.ts` file, as in `vite.config.ts`, because Node may load it without a bundler.

/** The address of the API that `pnpm dev:web` uses, the one where Compose publishes it. */
const LOCAL_API_URL = 'http://127.0.0.1:3000';

/** The public variables that the build reads, from the environment or a `.env` file. */
export interface BuildEnv extends SentryEnv {
  readonly VITE_API_BASE_URL?: string;
}

/**
 * What `vite.config.ts` writes into the code in place of `import.meta.env`. Throws when the web
 * cannot be built as it is: without the address of the API, or with a DSN of Sentry without the
 * rest of its configuration, or with a value that cannot be right (ADR-0006). `command` is Vite's:
 * `build` to compile, and `serve` for `pnpm dev:web`.
 */
export function buildDefines(command: 'build' | 'serve', env: BuildEnv): Record<string, string> {
  const apiBaseUrl = env.VITE_API_BASE_URL;
  // A build without it would quietly ship a site that calls the machine of each visitor.
  if (command === 'build' && apiBaseUrl === undefined) {
    throw new Error('VITE_API_BASE_URL is required to build the web, as in http://127.0.0.1:3000.');
  }
  const sentry = readSentryConfig(env);

  return {
    'import.meta.env.VITE_API_BASE_URL': JSON.stringify(apiBaseUrl ?? LOCAL_API_URL),
    // Empty without a DSN, also for one made of spaces. `main.tsx` then reads an empty text, the
    // build knows that its condition is false, and leaves out the `import()` and Sentry's chunk.
    'import.meta.env.VITE_SENTRY_DSN': JSON.stringify(sentry?.dsn ?? ''),
  };
}
