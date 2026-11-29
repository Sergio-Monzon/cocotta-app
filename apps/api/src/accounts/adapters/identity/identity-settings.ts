// The settings of Identity Platform in the API (ADR-0011), read once, before the app exists. None of
// them is a secret: a project ID and an emulator host can be repeated in a message, as `parsePort`
// does with the port.

type Environment = Readonly<Record<string, string | undefined>>;

/** What the API needs to talk to Identity Platform, or to its emulator. */
export interface IdentitySettings {
  /** The project whose ID tokens the API accepts: their audience must be this one. */
  projectId: string;
}

/**
 * Google's rule for a project ID: a lowercase letter, then lowercase letters, digits and hyphens, 6
 * to 30 characters in all (`gcloud projects create`).
 */
const PROJECT_ID = /^[a-z][a-z0-9-]{5,29}$/;

/** A project with no real resources, which the emulators use (ADR-0004). */
const DEMO_PREFIX = 'demo-';

/** A label of a host name. An IPv4 address is four of them. */
const LABEL = '[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?';

/** `host:port`, with no scheme and no path: the Admin SDK adds both itself. */
const EMULATOR_HOST = new RegExp(
  `^(?:${LABEL}(?:\\.${LABEL})*|\\[[0-9A-Fa-f:.]+\\]):([1-9][0-9]{0,4})$`,
);

const HIGHEST_PORT = 65_535;

function readProjectId(value: string | undefined): string {
  if (value === undefined || value === '') {
    throw new Error(
      'FIREBASE_PROJECT_ID is not set: it is the Firebase project whose ID tokens the API accepts, ' +
        'as in demo-cocotta with the emulator (ADR-0011).',
    );
  }
  if (!PROJECT_ID.test(value)) {
    throw new Error(
      `FIREBASE_PROJECT_ID has an invalid value, "${value}": a project ID has 6 to 30 lowercase ` +
        'letters, digits and hyphens, and starts with a letter (ADR-0011).',
    );
  }
  return value;
}

/**
 * Refuses the emulator anywhere that could be real. With `FIREBASE_AUTH_EMULATOR_HOST`, the Admin
 * SDK talks only to the emulator and accepts the unsigned tokens that it issues, so a token written
 * by hand would pass. Cloud Run sets `K_SERVICE` in every service, and a project that does not start
 * with `demo-` may have real accounts. `NODE_ENV` says nothing here: the image sets it to
 * `production`, also in Compose.
 */
function checkEmulatorHost(
  host: string,
  projectId: string,
  cloudRunService: string | undefined,
): void {
  if (cloudRunService !== undefined) {
    throw new Error(
      'FIREBASE_AUTH_EMULATOR_HOST is set, and K_SERVICE says that this is Cloud Run: there, the ' +
        'Admin SDK must check the signature of every token. Remove the variable (ADR-0011).',
    );
  }
  if (!projectId.startsWith(DEMO_PREFIX)) {
    throw new Error(
      `FIREBASE_AUTH_EMULATOR_HOST is set, and FIREBASE_PROJECT_ID, "${projectId}", does not start ` +
        'with demo-: the emulator is only for a project with no real accounts (ADR-0011).',
    );
  }
  if (host === '') {
    throw new Error(
      'FIREBASE_AUTH_EMULATOR_HOST is empty: set it to host:port, as in firebase-auth:9099, or ' +
        'leave it unset (ADR-0011).',
    );
  }
  const port = EMULATOR_HOST.exec(host)?.[1];
  if (port === undefined || Number(port) > HIGHEST_PORT) {
    throw new Error(
      `FIREBASE_AUTH_EMULATOR_HOST has an invalid value, "${host}": it must be host:port, with no ` +
        'scheme, as in firebase-auth:9099 (ADR-0011).',
    );
  }
}

/**
 * Reads `FIREBASE_PROJECT_ID`, and checks `FIREBASE_AUTH_EMULATOR_HOST` against it and `K_SERVICE`,
 * or throws, so that the API does not start with settings that cannot be right. It does not return
 * the emulator host: the Admin SDK reads that variable itself, when the app creates its Auth service.
 */
export function readIdentitySettings(env: Environment): IdentitySettings {
  const projectId = readProjectId(env.FIREBASE_PROJECT_ID);
  const emulatorHost = env.FIREBASE_AUTH_EMULATOR_HOST;
  if (emulatorHost !== undefined) checkEmulatorHost(emulatorHost, projectId, env.K_SERVICE);
  return { projectId };
}
