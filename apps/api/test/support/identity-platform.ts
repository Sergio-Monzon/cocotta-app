import { generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import { createServer } from 'node:http';
import { Agent } from 'node:https';
import { Duplex, duplexPair } from 'node:stream';

import { deleteApp, initializeApp, type Credential } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';

// Identity Platform as the Admin SDK meets it in production, with no emulator and no network. Its
// ID tokens are signed with RS256, and the SDK checks them with the public keys that Google
// publishes, which it fetches with the `httpAgent` of the app (`firebase-admin` 14.5.1: the
// constructor of `FirebaseTokenVerifier`, in `lib/auth/token-verifier.js`, and `UrlKeyFetcher`, in
// `lib/utils/jwt.js`). Here that agent is a fake Google, in memory, so no request of the SDK leaves
// the process. Every key is generated when the tests run, so the repository holds none.

/** The project of these tests: a `demo-` one, as for the emulator, so it cannot be a real one. */
export const PROJECT_ID = 'demo-cocotta';

/** Where the SDK asks for the keys, as host and path. */
export const GOOGLE_KEYS_URL =
  'www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

/** The key that the fake Google publishes, under `KID`, and one that it does not publish. */
const KID = 'fake-google-key';
const GOOGLE_KEY = generateKeyPairSync('rsa', { modulusLength: 2048 });
const ANOTHER_KEY = generateKeyPairSync('rsa', { modulusLength: 2048 });

/**
 * What the fake Google answers when the SDK asks for its keys: the keys, no connection at all, a
 * connection that it accepts and never answers, or any other answer, such as a 500.
 */
export type GoogleAnswer =
  | 'its keys'
  | 'no connection'
  | 'no answer'
  | { status: number; contentType: string; body: string };

export interface FakeGoogle {
  /** The host and path of every request that the SDK sent, in order. */
  requests: string[];
  /** What it answers from now on. At first, its keys. */
  answer(next: GoogleAnswer): void;
}

/** The host and path of a request, from the head that Node writes for it. */
function hostAndPathOf(head: string): string {
  const [requestLine = '', ...headers] = head.split('\r\n');
  const host = headers.find((header) => header.toLowerCase().startsWith('host:')) ?? '';
  return `${host.slice('host:'.length).trim()}${requestLine.split(' ')[1] ?? ''}`;
}

/**
 * A connection that fails as soon as the request is written, as one to a host out of reach does. A
 * refused connection, because the SDK repeats a reset one or a timeout with waits of seconds.
 */
function noConnection(requests: string[]): Duplex {
  return new Duplex({
    read() {
      // Nothing ever arrives.
    },
    write(chunk: Buffer, _encoding, done) {
      requests.push(hostAndPathOf(chunk.toString('latin1')));
      done(
        Object.assign(new Error('connect ECONNREFUSED (no network in these tests)'), {
          code: 'ECONNREFUSED',
        }),
      );
    },
  });
}

/**
 * Google, as an HTTP server that never listens: the agent hands it one end of a pair of streams
 * for each connection, which Node allows on both sides. Google publishes certificates; the SDK
 * takes the public key of each one, so publishing the key alone is the same to it.
 */
function fakeGoogle(): { agent: Agent; google: FakeGoogle } {
  let current: GoogleAnswer = 'its keys';
  const requests: string[] = [];
  const server = createServer((request, response) => {
    requests.push(`${request.headers.host ?? ''}${request.url ?? ''}`);
    if (current === 'its keys') {
      const key = GOOGLE_KEY.publicKey.export({ type: 'spki', format: 'pem' });
      response.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
      response.end(JSON.stringify({ [KID]: key }));
    } else if (current !== 'no connection' && current !== 'no answer') {
      response.writeHead(current.status, { 'content-type': current.contentType });
      response.end(current.body);
    }
    // With 'no answer', the request stays open until the agent is destroyed, as with a Google that
    // takes the connection and then hangs: the SDK has no deadline of its own for it (ADR-0011).
  });

  class GoogleAgent extends Agent {
    override createConnection(): Duplex {
      if (current === 'no connection') return noConnection(requests);
      const [client, google] = duplexPair();
      server.emit('connection', google);
      return client;
    }
  }

  return {
    agent: new GoogleAgent(),
    google: {
      requests,
      answer(next) {
        current = next;
      },
    },
  };
}

/** Verifying a token never needs them: it only fetches public keys. */
const NO_CREDENTIAL: Credential = {
  getAccessToken: () => Promise.reject(new Error('These tests have no credentials for Google.')),
};

export interface OfflineIdentityPlatform {
  /** The Auth service of a Firebase app with no emulator, whose requests only reach `google`. */
  auth: Auth;
  google: FakeGoogle;
  stop(): Promise<void>;
}

/** A Firebase app of its own, with a fake Google that answers its keys until told otherwise. */
export function startOfflineIdentityPlatform(): OfflineIdentityPlatform {
  const { agent, google } = fakeGoogle();
  const app = initializeApp(
    { projectId: PROJECT_ID, credential: NO_CREDENTIAL, httpAgent: agent },
    `offline-identity-platform-${randomUUID()}`,
  );
  // The SDK decides in `getAuth`, once, whether it talks to the emulator (ADR-0011), so the
  // variable is unset only for that call, and put back as it was.
  const emulator = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
  let auth: Auth;
  try {
    auth = getAuth(app);
  } finally {
    if (emulator !== undefined) process.env.FIREBASE_AUTH_EMULATOR_HOST = emulator;
  }
  return {
    auth,
    google,
    async stop() {
      await deleteApp(app);
      agent.destroy();
    },
  };
}

function base64url(text: string): string {
  return Buffer.from(text).toString('base64url');
}

/**
 * An ID token of `PROJECT_ID` for `uid`, as Identity Platform issues one: RS256, with the `kid` of
 * the key that signed it, valid for an hour, and with `claims` over the usual ones.
 */
export function idToken(
  uid: string,
  {
    kid = KID,
    signedBy = 'google',
    claims = {},
  }: {
    kid?: string;
    signedBy?: 'google' | 'someone else';
    claims?: Record<string, unknown>;
  } = {},
): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'RS256', kid, typ: 'JWT' }));
  const payload = base64url(
    JSON.stringify({
      iss: `https://securetoken.google.com/${PROJECT_ID}`,
      aud: PROJECT_ID,
      auth_time: now,
      user_id: uid,
      sub: uid,
      iat: now,
      exp: now + 3600,
      email_verified: true,
      firebase: { identities: {}, sign_in_provider: 'password' },
      ...claims,
    }),
  );
  const key = signedBy === 'google' ? GOOGLE_KEY.privateKey : ANOTHER_KEY.privateKey;
  const signature = sign('sha256', Buffer.from(`${header}.${payload}`), key).toString('base64url');
  return `${header}.${payload}.${signature}`;
}

/** An unsigned JWT with `header` and the payload `payload`, written as is. */
function unsigned(header: object, payload: string): string {
  return `${base64url(JSON.stringify(header))}.${base64url(payload)}.`;
}

/**
 * Tokens that anyone can send, built here so that the repository holds no text shaped like a JWT.
 * Their payload is not a JSON object, and `firebase-admin` 14.5.1 fails on each with an error with
 * no code, before it fetches any key: a `SyntaxError` while decoding the first one, and a
 * `TypeError` while reading the claims of the other two (`verifyContent`, in
 * `lib/auth/token-verifier.js`).
 */
export const MALFORMED_TOKENS: readonly (readonly [name: string, token: string])[] = [
  ['a payload that is not JSON', unsigned({ typ: 'JWT' }, 'x')],
  ['a payload that is null', unsigned({ typ: 'JWT' }, 'null')],
  [
    'the shape of an old custom token, with a `d` that is no object',
    unsigned({ alg: 'HS256' }, '{"v":0,"d":1}'),
  ],
];
