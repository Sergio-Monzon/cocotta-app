import { readIdentityConfig, type IdentityEnv } from '../shared/identity/identity-config.ts';
import { readSentryConfig, type SentryEnv } from '../shared/observability/sentry-config.ts';

// Only `vite.config.ts` imports this file, so it runs when the web is built and never reaches the
// bundle. It lives in `src` to be linted and measured like the rest of the app. Its imports name the
// `.ts` file, as in `vite.config.ts`, because Node may load them without a bundler.

/** The address of the API that `pnpm dev:web` uses, the one where Compose publishes it. */
const LOCAL_API_URL = 'http://127.0.0.1:3000';

/**
 * The Auth emulator of Compose, which `pnpm dev:web` uses (ADR-0011): its demo project, and the
 * address where Compose publishes it. The emulator takes any web key, so this one only has to look
 * like one.
 */
const LOCAL_IDENTITY = {
  VITE_FIREBASE_API_KEY: 'emulator-accepts-any-key',
  VITE_FIREBASE_PROJECT_ID: 'demo-cocotta',
  VITE_FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
} as const satisfies IdentityEnv;

/** The public variables that the build reads, from the environment or a `.env` file. */
export interface BuildEnv extends SentryEnv, IdentityEnv {
  readonly VITE_API_BASE_URL?: string;
}

/** In development, each setting of Firebase that the environment leaves out is the one of Compose. */
function withLocalIdentity(env: IdentityEnv): IdentityEnv {
  return {
    VITE_FIREBASE_API_KEY: env.VITE_FIREBASE_API_KEY ?? LOCAL_IDENTITY.VITE_FIREBASE_API_KEY,
    VITE_FIREBASE_PROJECT_ID:
      env.VITE_FIREBASE_PROJECT_ID ?? LOCAL_IDENTITY.VITE_FIREBASE_PROJECT_ID,
    VITE_FIREBASE_AUTH_EMULATOR_HOST:
      env.VITE_FIREBASE_AUTH_EMULATOR_HOST ?? LOCAL_IDENTITY.VITE_FIREBASE_AUTH_EMULATOR_HOST,
  };
}

/**
 * What `vite.config.ts` writes into the code in place of `import.meta.env`. Throws when the web
 * cannot be built as it is: without the address of the API, without the web key or the project of
 * Firebase, with the emulator for a project that is not `demo-`, with a DSN of Sentry without the
 * rest of its configuration, or with a value that cannot be right (ADR-0006, ADR-0011). `command` is
 * Vite's: `build` to compile, and `serve` for `pnpm dev:web`.
 */
export function buildDefines(command: 'build' | 'serve', env: BuildEnv): Record<string, string> {
  const apiBaseUrl = env.VITE_API_BASE_URL;
  // A build without it would quietly ship a site that calls the machine of each visitor.
  if (command === 'build' && apiBaseUrl === undefined) {
    throw new Error('VITE_API_BASE_URL is required to build the web, as in http://127.0.0.1:3000.');
  }
  const identity = readIdentityConfig(command === 'serve' ? withLocalIdentity(env) : env);
  const sentry = readSentryConfig(env);

  return {
    'import.meta.env.VITE_API_BASE_URL': JSON.stringify(apiBaseUrl ?? LOCAL_API_URL),
    'import.meta.env.VITE_FIREBASE_API_KEY': JSON.stringify(identity.apiKey),
    'import.meta.env.VITE_FIREBASE_PROJECT_ID': JSON.stringify(identity.projectId),
    // Empty outside local and the CI, so the loader never connects to an emulator.
    'import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_HOST': JSON.stringify(identity.emulatorHost ?? ''),
    // Empty without a DSN, also for one made of spaces. `main.tsx` then reads an empty text, the
    // build knows that its condition is false, and leaves out the `import()` and Sentry's chunk.
    'import.meta.env.VITE_SENTRY_DSN': JSON.stringify(sentry?.dsn ?? ''),
  };
}
