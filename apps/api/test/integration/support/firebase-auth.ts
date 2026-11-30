import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { Test, type TestingModule } from '@nestjs/testing';
import { GenericContainer, Wait, type StartedTestContainer } from 'testcontainers';
import { vi } from 'vitest';

import { IdentityModule } from '../../../src/accounts/adapters/identity/identity.module.js';
import {
  IDENTITY_PROVIDER,
  type IdentityProvider,
} from '../../../src/accounts/application/ports/identity-provider.js';

// The Firebase Auth emulator of Compose, built from its own Dockerfile (`docker/firebase-auth`), so
// these tests run the image that `docker compose up` runs, and no third-party image (ADR-0004).

const EMULATOR_URL = new URL('../../../../../docker/firebase-auth/', import.meta.url);
const EMULATOR_FOLDER = fileURLToPath(EMULATOR_URL);
const COMPOSE_FILE = new URL('../../../../../compose.yaml', import.meta.url);
const EMULATOR_PORT = 9099;

// A fixed name, kept after the run, so that the next run reuses the image and its layers instead of
// installing firebase-tools again. Compose builds its own copy, under another name.
const IMAGE = 'cocotta-firebase-auth-test:latest';

// The emulator accepts any API key: it only has to be there, as the web SDK always sends one.
const API_KEY = 'fake-api-key';

/** Where no emulator answers: nothing listens on port 1, as in the tests of the database. */
export const UNREACHABLE_EMULATOR = '127.0.0.1:1';

/**
 * `IdentityModule` as the API builds it, with its own Firebase app. The Admin SDK reads
 * `FIREBASE_AUTH_EMULATOR_HOST` when the module creates the Auth service, so it is set first, and
 * stays set until the test calls `vi.unstubAllEnvs()` after closing the module, as in Compose. The
 * check of the connection runs on `moduleRef.init()`, as `listen` runs it in `main.ts`, so that a test
 * can use a module whose emulator does not answer.
 */
export async function startIdentity(
  projectId: string,
  emulatorHost: string,
): Promise<{ moduleRef: TestingModule; identity: IdentityProvider }> {
  vi.stubEnv('FIREBASE_AUTH_EMULATOR_HOST', emulatorHost);
  const moduleRef = await Test.createTestingModule({
    imports: [IdentityModule.forRoot({ projectId })],
  }).compile();
  return { moduleRef, identity: moduleRef.get<IdentityProvider>(IDENTITY_PROVIDER) };
}

/**
 * The demo project of the emulator, which its Dockerfile names and Compose gives the API. If the two
 * drifted apart, the API would ask the emulator about another project, so anything else fails here.
 */
export async function emulatorProjectId(): Promise<string> {
  const dockerfile = await readFile(new URL('Dockerfile', EMULATOR_URL), 'utf8');
  const compose = await readFile(COMPOSE_FILE, 'utf8');
  const inImage = [...dockerfile.matchAll(/"--project", "([^"]+)"/g)].map((match) => match[1]);
  const inCompose = [...compose.matchAll(/^\s*FIREBASE_PROJECT_ID:\s*(\S+)\s*$/gm)].map(
    (match) => match[1],
  );
  const [projectId] = inImage;
  if (
    projectId === undefined ||
    inImage.length !== 1 ||
    inCompose.length !== 1 ||
    projectId !== inCompose[0]
  ) {
    throw new Error(
      `Expected one demo project in docker/firebase-auth/Dockerfile and the same one in ` +
        `compose.yaml, found ${JSON.stringify(inImage)} and ${JSON.stringify(inCompose)}`,
    );
  }
  return projectId;
}

export interface FirebaseAuthEmulator {
  /** `host:port`, the value of `FIREBASE_AUTH_EMULATOR_HOST` for the Admin SDK. */
  host: string;
  projectId: string;
  /** Signs in with the REST API, as the web SDK does, and returns the ID token. */
  signIn(email: string, password: string): Promise<string>;
  /**
   * What the web does to verify an email (ADR-0011): `sendEmailVerification`, which asks Identity
   * Platform to send the email, and then the code of its link. The emulator sends nothing, and
   * keeps the codes it would have sent.
   */
  verifyEmail(email: string, idToken: string): Promise<void>;
  /** Disables the account, as the console of Identity Platform can. */
  disableUser(uid: string): Promise<void>;
  /** Deletes every account, so that no test sees another's. */
  clearAccounts(): Promise<void>;
  stop(): Promise<void>;
}

/** Fails with the status and the error that the emulator names, as in `EMAIL_NOT_FOUND`. */
async function call(
  method: 'GET' | 'POST' | 'DELETE',
  url: string,
  { body, token }: { body?: object; token?: string } = {},
): Promise<unknown> {
  const response = await fetch(url, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token === undefined ? {} : { authorization: `Bearer ${token}` }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const answer: unknown = await response.json();
  if (!response.ok) {
    throw new Error(`The emulator answered ${String(response.status)}: ${JSON.stringify(answer)}`);
  }
  return answer;
}

function withEmulator(container: StartedTestContainer, projectId: string): FirebaseAuthEmulator {
  const host = `${container.getHost()}:${String(container.getMappedPort(EMULATOR_PORT))}`;
  const client = (method: string) =>
    `http://${host}/identitytoolkit.googleapis.com/v1/accounts:${method}?key=${API_KEY}`;
  const emulator = `http://${host}/emulator/v1/projects/${projectId}`;

  return {
    host,
    projectId,
    async signIn(email, password) {
      const answer = (await call('POST', client('signInWithPassword'), {
        body: { email, password, returnSecureToken: true },
      })) as { idToken: string };
      return answer.idToken;
    },
    async verifyEmail(email, idToken) {
      await call('POST', client('sendOobCode'), { body: { requestType: 'VERIFY_EMAIL', idToken } });
      const { oobCodes } = (await call('GET', `${emulator}/oobCodes`)) as {
        oobCodes: { email: string; oobCode: string; requestType: string }[];
      };
      const sent = oobCodes.findLast(
        (code) => code.email === email && code.requestType === 'VERIFY_EMAIL',
      );
      if (sent === undefined) throw new Error('The emulator kept no verification email.');
      await call('POST', client('update'), { body: { oobCode: sent.oobCode } });
    },
    async disableUser(uid) {
      // As an administrator: the emulator takes `owner` as the token of one.
      await call(
        'POST',
        `http://${host}/identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:update`,
        { body: { localId: uid, disableUser: true }, token: 'owner' },
      );
    },
    async clearAccounts() {
      await call('DELETE', `${emulator}/accounts`);
    },
    async stop() {
      await container.stop();
    },
  };
}

/** Builds the image of Compose, starts it and waits until it answers. */
export async function startFirebaseAuthEmulator(): Promise<FirebaseAuthEmulator> {
  const projectId = await emulatorProjectId();
  const image = await GenericContainer.fromDockerfile(EMULATOR_FOLDER).build(IMAGE, {
    deleteOnExit: false,
  });
  const container = await image
    .withExposedPorts(EMULATOR_PORT)
    .withWaitStrategy(Wait.forHttp('/', EMULATOR_PORT))
    // Alone, it answers in seconds. `pnpm test:coverage` starts three of them at once, next to the
    // Postgres of every file and the unit tests, and the default 60 s ran out there (M2, T6). The
    // hooks of these tests already wait up to 180 s.
    .withStartupTimeout(150_000)
    .start();
  return withEmulator(container, projectId);
}

/** A token that the emulator could have issued, unsigned as all of its tokens are. */
export function unsignedToken(claims: Record<string, unknown>): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${part({ alg: 'none', typ: 'JWT' })}.${part(claims)}.`;
}

/** The claims of an ID token of `projectId`, for `uid`, signed in at `authTime`, in seconds. */
export function idTokenClaims(
  projectId: string,
  uid: string,
  { authTime, expiresAt }: { authTime: number; expiresAt: number },
): Record<string, unknown> {
  return {
    iss: `https://securetoken.google.com/${projectId}`,
    aud: projectId,
    auth_time: authTime,
    user_id: uid,
    sub: uid,
    iat: authTime,
    exp: expiresAt,
    email_verified: false,
    firebase: { identities: {}, sign_in_provider: 'password' },
  };
}
