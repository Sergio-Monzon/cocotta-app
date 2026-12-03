// The public settings of Firebase Authentication in the web (ADR-0011), fixed when the web is built.
// `vite.config.ts` reads them first, through `buildDefines`, so a wrong value stops the build instead
// of reaching people. None is a secret: the web key only names the project, and all of them end up
// in the public JavaScript. They are never written to a log either, and a refusal names the
// variable without repeating its value.

export interface IdentityEnv {
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_FIREBASE_PROJECT_ID?: string;
  readonly VITE_FIREBASE_AUTH_EMULATOR_HOST?: string;
}

export interface IdentityConfig {
  /** The web key of the Firebase project, as its console shows it. */
  readonly apiKey: string;
  /** The project whose accounts the web signs in to, the same one that the API trusts. */
  readonly projectId: string;
  /** `host:port` of the Auth emulator, only in local and in the CI. */
  readonly emulatorHost: string | undefined;
}

/**
 * What a web key is made of. The SDK refuses a colon, and a space or a quote can only come from a
 * value copied wrong.
 */
const API_KEY = /^[A-Za-z0-9_-]+$/;

/**
 * Google's rule for a project ID: a lowercase letter, then lowercase letters, digits and hyphens, 6
 * to 30 characters in all (`gcloud projects create`). The API reads it with the same rule.
 */
const PROJECT_ID = /^[a-z][a-z0-9-]{5,29}$/;

/** A project with no real resources, which the emulators use (ADR-0004). */
const DEMO_PREFIX = 'demo-';

/** A label of a host name. An IPv4 address is four of them. */
const LABEL = '[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?';

/** `host:port`, with no scheme and no path, as in the API: the loader adds `http://` itself. */
const EMULATOR_HOST = new RegExp(
  `^(?:${LABEL}(?:\\.${LABEL})*|\\[[0-9A-Fa-f:.]+\\]):([1-9][0-9]{0,4})$`,
);

const HIGHEST_PORT = 65_535;

function invalid(name: keyof IdentityEnv, reason: string): Error {
  return new Error(`${name} ${reason} (ADR-0011).`);
}

function required(env: IdentityEnv, name: keyof IdentityEnv, example: string): string {
  const value = env[name]?.trim() ?? '';
  if (value === '') throw invalid(name, `is required to build the web, ${example}`);
  return value;
}

function readApiKey(env: IdentityEnv): string {
  const key = required(env, 'VITE_FIREBASE_API_KEY', 'as the console of the project shows it');
  if (!API_KEY.test(key)) {
    throw invalid(
      'VITE_FIREBASE_API_KEY',
      'has an invalid value: a web key has only letters, digits, hyphens and underscores',
    );
  }
  return key;
}

function readProjectId(env: IdentityEnv): string {
  const project = required(env, 'VITE_FIREBASE_PROJECT_ID', 'as in demo-cocotta with the emulator');
  if (!PROJECT_ID.test(project)) {
    throw invalid(
      'VITE_FIREBASE_PROJECT_ID',
      'has an invalid value: a project ID has 6 to 30 lowercase letters, digits and hyphens, ' +
        'and starts with a letter',
    );
  }
  return project;
}

/**
 * The emulator takes any password and any key, so it is only for a project with no real accounts.
 * The API refuses it in the same way, and a build for people never names it.
 */
function readEmulatorHost(env: IdentityEnv, projectId: string): string | undefined {
  // Empty means none: Compose and the image pass every build argument, also an unset one, as ''.
  const host = env.VITE_FIREBASE_AUTH_EMULATOR_HOST?.trim() ?? '';
  if (host === '') return undefined;
  if (!projectId.startsWith(DEMO_PREFIX)) {
    throw invalid(
      'VITE_FIREBASE_AUTH_EMULATOR_HOST',
      'is set, and VITE_FIREBASE_PROJECT_ID does not start with demo-: the emulator is only for ' +
        'a project with no real accounts. Leave it empty for a real project',
    );
  }
  const port = EMULATOR_HOST.exec(host)?.[1];
  if (port === undefined || Number(port) > HIGHEST_PORT) {
    throw invalid(
      'VITE_FIREBASE_AUTH_EMULATOR_HOST',
      'has an invalid value: it must be host:port, with no scheme, as in 127.0.0.1:9099',
    );
  }
  return host;
}

/**
 * Reads the settings, or throws when the web cannot be built with them: without the web key or the
 * project, with a value that cannot be right, or with the emulator for a project that may have real
 * accounts. None of them has a default here: `buildDefines` gives `pnpm dev:web` those of Compose.
 */
export function readIdentityConfig(env: IdentityEnv): IdentityConfig {
  const apiKey = readApiKey(env);
  const projectId = readProjectId(env);
  return Object.freeze({ apiKey, projectId, emulatorHost: readEmulatorHost(env, projectId) });
}
