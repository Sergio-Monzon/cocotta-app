import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  assetPaths,
  checkApi,
  checkMe,
  checkWeb,
  contentPolicy,
  entryModule,
  IMMUTABLE,
  judgePhotoStorage,
  judgeService,
  judgeSettings,
  NO_CACHE,
  NO_CACHE_PATHS,
  SECURITY_HEADERS,
  serviceUrl,
} from '../check-deployment.mjs';

const SCRIPT = join(import.meta.dirname, '..', 'check-deployment.mjs');
const REVISION = 'cocotta-api-1a2b3c4-12-1';
const PREVIOUS = 'cocotta-api-9f8e7d6-11-1';
const PROJECT = 'cocotta-demo-123456';
/** Short waits, so that a test of a failure does not take a minute. */
const FAST = { attempts: 3, delayMs: 5 };
const quiet = () => undefined;

/** Runs the script as the workflow does, and returns how it ended and what it printed. */
async function run(...args) {
  try {
    const { stdout, stderr } = await promisify(execFile)(process.execPath, [SCRIPT, ...args]);
    return { code: 0, stdout, stderr };
  } catch (error) {
    return { code: error.code, stdout: error.stdout, stderr: error.stderr };
  }
}

/** The policy of a build for the public demo, trimmed, with `connect` as what it may call. */
const policyFor = (connect) =>
  `default-src 'self'; script-src 'self'; connect-src 'self' ${connect} ` +
  "https://identitytoolkit.googleapis.com https://securetoken.googleapis.com; object-src 'none'";
const POLICY = policyFor('https://cocotta-api-123456789012.europe-west1.run.app');

/**
 * The `index.html` of a build, as Vite writes it, trimmed. With `preload`, a `modulepreload` link
 * of another chunk comes before the entry script.
 */
function indexHtml(hash, { preload = false, policy = POLICY } = {}) {
  const chunk = preload
    ? `<link rel="modulepreload" crossorigin href="/assets/vendor-${hash}.js">`
    : '';
  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="${policy}" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="icon" href="/favicon.ico" sizes="32x32" />
    <script src="/theme.js"></script>
    ${chunk}
    <script type="module" crossorigin src="/assets/index-${hash}.js"></script>
    <link rel="stylesheet" crossorigin href="/assets/index-${hash}.css">
  <link rel="manifest" href="/manifest.webmanifest"><script id="vite-plugin-pwa:register-sw" src="/registerSW.js"></script></head>
  <body><div id="root"></div></body>
</html>
`;
}

/** The environment of the service, as the workflow sets it: two values and one secret. */
const SETTINGS = {
  cors: { name: 'CORS_ALLOWED_ORIGINS', value: 'https://cocotta.pages.dev' },
  project: { name: 'FIREBASE_PROJECT_ID', value: PROJECT },
  database: {
    name: 'DATABASE_URL',
    valueFrom: { secretKeyRef: { key: 'latest', name: 'cocotta-database-url-pooled' } },
  },
  storage: {
    name: 'PHOTO_STORAGE_ENDPOINT',
    value: 'https://0123456789abcdef0123456789abcdef.eu.r2.cloudflarestorage.com',
  },
  storageKey: {
    name: 'PHOTO_STORAGE_SECRET_KEY',
    valueFrom: { secretKeyRef: { key: 'latest', name: 'cocotta-photo-storage-key' } },
  },
};

/** What `gcloud run services describe --format=json` prints, reduced to what the check reads. */
function service({
  created = REVISION,
  ready = REVISION,
  traffic,
  url,
  env = Object.values(SETTINGS),
} = {}) {
  return {
    apiVersion: 'serving.knative.dev/v1',
    kind: 'Service',
    spec: { template: { spec: { containers: [{ image: 'api', env }] } } },
    status: {
      url: url ?? 'https://cocotta-api-123456789012.europe-west1.run.app',
      latestCreatedRevisionName: created,
      latestReadyRevisionName: ready,
      traffic: traffic ?? [{ revisionName: ready, percent: 100, latestRevision: true }],
    },
  };
}

/** A local server that answers with `respond(path, request)`, on a free port of 127.0.0.1. */
async function serve(respond) {
  const server = createServer((request, response) => {
    const { status = 200, headers = {}, body = '' } = respond(request.url, request);
    response.writeHead(status, headers);
    response.end(body);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return { origin: `http://127.0.0.1:${String(port)}`, close: () => server.close() };
}

/** The three headers of ADR-0014, written here as the ADR has them. */
const SECURITY = {
  'content-security-policy': "frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
};

/** What Cloudflare's edge gave `/index.html` right after the first deployment (ADR-0007). */
const STALE = 'public, s-maxage=604800';

/**
 * Pages as `_headers` and its documentation describe it: every file outside `/assets` with
 * `no-cache`, the hashed assets kept for a year, `/index.html` sent to `/`, any route of the app
 * answered with `index.html`, and the security headers on all of them. `builds` is what `/` serves
 * on each request, the last one repeated. `override` replaces the answer to a path, and keeps the
 * security headers that it does not set: `undefined` takes one away. `stale` counts, for a path, the
 * first requests that get a 200 with the headers of the previous deployment instead, as the edge
 * gave right after the switch: another `Cache-Control`, and no security header.
 */
function pages({ builds, override = {}, stale = {} }) {
  let served = 0;
  const left = { ...stale };
  const fresh = (path) => {
    if (path in override) return override[path];
    if (path === '/index.html') return { status: 308, headers: { location: '/' } };
    if (path.startsWith('/assets/')) {
      return {
        headers: { 'cache-control': IMMUTABLE, 'content-type': 'text/javascript' },
        body: '//',
      };
    }
    const html = builds[Math.min(served, builds.length - 1)];
    if (path === '/') served += 1;
    return { headers: { 'cache-control': NO_CACHE, 'content-type': 'text/html' }, body: html };
  };
  return (path) => {
    const answer = fresh(path);
    if ((left[path] ?? 0) === 0) {
      const headers = Object.entries({ ...SECURITY, ...answer.headers });
      return {
        ...answer,
        headers: Object.fromEntries(headers.filter(([, value]) => value !== undefined)),
      };
    }
    left[path] -= 1;
    return { headers: { 'cache-control': STALE }, body: answer.body };
  };
}

describe('judgeService', () => {
  it('passes when the new revision is the latest, is ready and receives all the traffic', () => {
    expect(judgeService(service(), REVISION)).toEqual([]);
  });

  it('passes with a tag that points to another revision without traffic', () => {
    const traffic = [
      { revisionName: REVISION, percent: 100, latestRevision: true },
      { revisionName: PREVIOUS, percent: 0, tag: 'previous' },
    ];

    expect(judgeService(service({ traffic }), REVISION)).toEqual([]);
  });

  it('fails when a newer revision exists, because then another run deployed', () => {
    expect(judgeService(service({ created: 'cocotta-api-other' }), REVISION)).toEqual([
      `The latest revision of the service is cocotta-api-other, not ${REVISION}, the one that this run deployed`,
    ]);
  });

  it('fails when the new revision never became ready', () => {
    const traffic = [{ revisionName: PREVIOUS, percent: 100, latestRevision: true }];

    expect(judgeService(service({ ready: PREVIOUS, traffic }), REVISION)).toEqual([
      `Revision ${REVISION} is not ready. The latest ready one is ${PREVIOUS}`,
      `Revision ${REVISION} receives 0 % of the traffic, not 100 % (${PREVIOUS}: 100 %)`,
    ]);
  });

  it('fails when the traffic is split, as after a rollback that pinned a revision', () => {
    const traffic = [
      { revisionName: REVISION, percent: 50 },
      { revisionName: PREVIOUS, percent: 50 },
    ];

    expect(judgeService(service({ traffic }), REVISION)).toEqual([
      `Revision ${REVISION} receives 50 % of the traffic, not 100 % (${PREVIOUS}: 50 %)`,
    ]);
  });

  it('fails when the service has no URL', () => {
    expect(judgeService(service({ url: '' }), REVISION)).toEqual(['The service has no URL']);
  });

  it('fails on an answer that is not a service', () => {
    expect(judgeService({}, REVISION)).toEqual([
      `The latest revision of the service is none, not ${REVISION}, the one that this run deployed`,
      `Revision ${REVISION} is not ready. The latest ready one is none`,
      `Revision ${REVISION} receives 0 % of the traffic, not 100 %`,
      'The service has no URL',
    ]);
  });
});

// ADR-0016: the photos stay in the European Union, and the key that writes them is never in the open.
describe('judgePhotoStorage', () => {
  const { storage, storageKey } = SETTINGS;
  const judge = (...env) => judgePhotoStorage(service({ env }));

  it('passes with the European storage and its key from the secret', () => {
    expect(judgePhotoStorage(service())).toEqual([]);
  });

  it.each([
    ['of no jurisdiction', 'https://0123456789abcdef0123456789abcdef.r2.cloudflarestorage.com'],
    ['of another one', 'https://0123456789abcdef0123456789abcdef.us.r2.cloudflarestorage.com'],
    ['in the open', 'http://0123456789abcdef0123456789abcdef.eu.r2.cloudflarestorage.com'],
    ['with no account', 'https://.eu.r2.cloudflarestorage.com'],
  ])('fails with a storage %s', (_, value) => {
    expect(judge({ ...storage, value }, storageKey)).toEqual([
      `PHOTO_STORAGE_ENDPOINT of the service is ${JSON.stringify(value)}, and it must be the European ` +
        'address of R2, as in https://<account>.eu.r2.cloudflarestorage.com (ADR-0016)',
    ]);
  });

  it('fails when the key is written as it is, and never repeats it', () => {
    const problems = judge(storage, { name: 'PHOTO_STORAGE_SECRET_KEY', value: 'a-secret-key' });

    expect(problems).toEqual([
      'PHOTO_STORAGE_SECRET_KEY of the service does not come from the secret cocotta-photo-storage-key',
    ]);
    expect(problems.join()).not.toContain('a-secret-key');
  });

  it('fails when the key comes from another secret', () => {
    const valueFrom = { secretKeyRef: { key: 'latest', name: 'cocotta-database-url' } };
    expect(judge(storage, { ...storageKey, valueFrom })).toHaveLength(1);
  });

  it('names both when the service has neither', () => {
    expect(judge()).toEqual([
      'The service has no PHOTO_STORAGE_ENDPOINT',
      'The service has no PHOTO_STORAGE_SECRET_KEY',
    ]);
    expect(judgePhotoStorage(null)).toHaveLength(2);
  });
});

describe('judgeSettings', () => {
  const { cors, project, database } = SETTINGS;
  const EMULATOR = 'FIREBASE_AUTH_EMULATOR_HOST';
  const NO_EMULATOR =
    `The service has ${EMULATOR}, with which the API would accept unsigned tokens. ` +
    'It must not exist there, not even empty (ADR-0011)';

  it('passes with the project, the pooled secret and no emulator', () => {
    expect(judgeSettings(service(), PROJECT)).toEqual([]);
  });

  it.each([
    ['with a value', { name: EMULATOR, value: 'auth:9099' }],
    ['empty', { name: EMULATOR, value: '' }],
    ['empty, with no value written', { name: EMULATOR }],
    ['from a secret', { ...database, name: EMULATOR }],
  ])('fails when the service has the variable of the emulator %s', (_, variable) => {
    const env = [cors, project, database, variable];

    expect(judgeSettings(service({ env }), PROJECT)).toEqual([NO_EMULATOR]);
  });

  it('fails when another container of the service has the variable of the emulator', () => {
    const answer = service();
    answer.spec.template.spec.containers.push({ env: [{ name: EMULATOR, value: '' }] });

    expect(judgeSettings(answer, PROJECT)).toEqual([NO_EMULATOR]);
  });

  it('fails when the service has no project', () => {
    expect(judgeSettings(service({ env: [cors, database] }), PROJECT)).toEqual([
      'The service has no FIREBASE_PROJECT_ID',
    ]);
  });

  it.each([
    ['another project', { ...project, value: 'demo-cocotta' }, '"demo-cocotta"'],
    ['an empty one', { name: project.name }, 'not a plain value'],
    ['a secret', { ...database, name: project.name }, 'not a plain value'],
  ])('fails when FIREBASE_PROJECT_ID is %s', (_, variable, found) => {
    expect(judgeSettings(service({ env: [cors, variable, database] }), PROJECT)).toEqual([
      `FIREBASE_PROJECT_ID of the service is ${found}, and it must be ${PROJECT}`,
    ]);
  });

  it('fails when the service has no database', () => {
    expect(judgeSettings(service({ env: [cors, project] }), PROJECT)).toEqual([
      'The service has no DATABASE_URL',
    ]);
  });

  it('fails when DATABASE_URL is written as it is, and never repeats it', () => {
    const value = 'postgres://someone:a-password@db.example.com/cocotta';
    const env = [cors, project, { name: 'DATABASE_URL', value }];

    const problems = judgeSettings(service({ env }), PROJECT);

    expect(problems).toEqual([
      'DATABASE_URL of the service does not come from a secret: it must be a reference to cocotta-database-url-pooled',
    ]);
    expect(problems.join()).not.toContain('a-password');
  });

  it('fails when DATABASE_URL comes from the direct connection, which is for the migrations', () => {
    const valueFrom = { secretKeyRef: { key: 'latest', name: 'cocotta-database-url' } };
    const env = [cors, project, { name: 'DATABASE_URL', valueFrom }];

    expect(judgeSettings(service({ env }), PROJECT)).toEqual([
      'DATABASE_URL of the service comes from the secret "cocotta-database-url", not from cocotta-database-url-pooled',
    ]);
  });

  it.each([
    ['nothing', null],
    ['no spec', {}],
    ['a container with no environment', service({ env: null })],
  ])('fails on a service with %s', (_, answer) => {
    expect(judgeSettings(answer, PROJECT)).toEqual([
      'The service has no FIREBASE_PROJECT_ID',
      'The service has no DATABASE_URL',
    ]);
  });
});

describe('serviceUrl', () => {
  it('gives the URL of the service when it is an https:// URL', () => {
    expect(serviceUrl(service())).toEqual({
      url: 'https://cocotta-api-123456789012.europe-west1.run.app',
    });
  });

  it.each([
    ['nothing', null],
    ['no status', {}],
    ['no URL', { status: {} }],
    ['an empty URL', service({ url: '' })],
    ['a URL that is not text', { status: { url: 42 } }],
  ])('says that the service has no URL when it has %s', (_, answer) => {
    expect(serviceUrl(answer)).toEqual({ problem: 'The service has no URL' });
  });

  it.each([
    'http://cocotta-api-123456789012.europe-west1.run.app',
    'cocotta-api-123456789012.europe-west1.run.app',
    ' https://cocotta-api-123456789012.europe-west1.run.app',
    // A second line, which `$GITHUB_OUTPUT` would read as another output.
    'https://cocotta-api-123456789012.europe-west1.run.app\nurl=https://example.com',
  ])('refuses %j, which is not an https:// URL that the web can call', (url) => {
    expect(serviceUrl(service({ url }))).toEqual({
      problem: `The URL of the service is ${JSON.stringify(url)}, not an https:// URL`,
    });
  });
});

describe('assetPaths', () => {
  it('reads the hashed files that index.html loads, once each', () => {
    const html = `${indexHtml('DOu6-DF4')}<link rel="modulepreload" href="/assets/index-DOu6-DF4.js">`;

    expect(assetPaths(html)).toEqual(['/assets/index-DOu6-DF4.js', '/assets/index-DOu6-DF4.css']);
  });

  it('reads nothing from a page without assets', () => {
    expect(assetPaths('<html><script src="/theme.js"></script></html>')).toEqual([]);
  });
});

describe('entryModule', () => {
  it('finds the entry script of the build', () => {
    expect(entryModule(indexHtml('DOu6-DF4'))).toBe('/assets/index-DOu6-DF4.js');
  });

  it('finds the entry script after a modulepreload of another chunk', () => {
    expect(entryModule(indexHtml('DOu6-DF4', { preload: true }))).toBe('/assets/index-DOu6-DF4.js');
  });

  it('finds nothing in a page without a module script from /assets/', () => {
    const html =
      '<html><script src="/theme.js"></script><script type="module" src="/main.js"></script>' +
      '<link rel="modulepreload" href="/assets/vendor-DOu6-DF4.js"></html>';

    expect(entryModule(html)).toBeUndefined();
  });
});

describe('contentPolicy', () => {
  it('reads the policy of the <meta> of the build', () => {
    expect(contentPolicy(indexHtml('DOu6-DF4'))).toBe(POLICY);
  });

  it.each([
    ['no policy', '<html><meta charset="UTF-8" /><meta name="theme-color" content="x" /></html>'],
    ['an empty policy', indexHtml('DOu6-DF4', { policy: '' })],
    // A browser applies both, so reading one of them would not say what the page allows.
    ['two policies', indexHtml('DOu6-DF4') + indexHtml('DOu6-DF4')],
  ])('reads nothing from a page with %s', (_, html) => {
    expect(contentPolicy(html)).toBeUndefined();
  });
});

describe('checkApi', () => {
  let server;

  afterEach(() => {
    server?.close();
  });

  async function api(respond) {
    server = await serve(respond);
    return server.origin;
  }

  const healthy = (origin) => () => ({
    headers: { 'content-type': 'application/json', 'access-control-allow-origin': origin },
    body: '{"status":"ok"}',
  });

  it('passes when /health answers ok to anyone and lets the web read it', async () => {
    const web = 'https://cocotta.pages.dev';
    const apiUrl = await api(healthy(web));

    expect(await checkApi({ apiUrl, webOrigin: web, ...FAST, log: quiet })).toEqual([]);
  });

  it('sends the origin of the web, as a browser would', async () => {
    const web = 'https://cocotta.pages.dev';
    const origins = [];
    const apiUrl = await api((path, request) => {
      origins.push(request.headers.origin);
      return healthy(web)();
    });

    await checkApi({ apiUrl, webOrigin: web, ...FAST, log: quiet });

    expect(origins).toEqual([web]);
  });

  it('waits for an instance that is still starting', async () => {
    const web = 'https://cocotta.pages.dev';
    let calls = 0;
    const apiUrl = await api(() => {
      calls += 1;
      return calls < 3 ? { status: 503, body: 'starting' } : healthy(web)();
    });

    expect(await checkApi({ apiUrl, webOrigin: web, ...FAST, log: quiet })).toEqual([]);
    expect(calls).toBe(3);
  });

  // Waiting cannot make a service public, so this one is never asked again.
  it.each([401, 403])('fails at once on a %i, and says how to make it public', async (status) => {
    let calls = 0;
    const apiUrl = await api(() => {
      calls += 1;
      return { status, body: 'Forbidden' };
    });

    const problems = await checkApi({
      apiUrl,
      webOrigin: 'https://x.pages.dev',
      ...FAST,
      log: quiet,
    });

    expect(problems).toEqual([
      `The API answered ${String(status)} at ${apiUrl}/health: the service is not public (--no-invoker-iam-check, docs/despliegue.md)`,
    ]);
    expect(calls).toBe(1);
  });

  it('fails after the last attempt when the API keeps failing', async () => {
    let calls = 0;
    const apiUrl = await api(() => {
      calls += 1;
      return { status: 500 };
    });

    const problems = await checkApi({
      apiUrl,
      webOrigin: 'https://x.pages.dev',
      ...FAST,
      log: quiet,
    });

    expect(problems).toEqual([`The API answered 500 at ${apiUrl}/health, not 200`]);
    expect(calls).toBe(FAST.attempts);
  });

  it('fails when nothing answers', async () => {
    const apiUrl = await api(() => ({}));
    server.close();

    const problems = await checkApi({
      apiUrl,
      webOrigin: 'https://x.pages.dev',
      ...FAST,
      log: quiet,
    });

    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(new RegExp(`^The API did not answer at ${apiUrl}/health: `));
  });

  it('fails on a body that is not the health answer', async () => {
    const web = 'https://cocotta.pages.dev';
    const apiUrl = await api(() => ({ ...healthy(web)(), body: '<html>' }));

    const problems = await checkApi({ apiUrl, webOrigin: web, ...FAST, log: quiet });

    expect(problems).toEqual([`The API answered 200 at ${apiUrl}/health without {"status":"ok"}`]);
  });

  it('fails when CORS does not let the web read the API', async () => {
    const apiUrl = await api(healthy('http://127.0.0.1:8080'));

    const problems = await checkApi({
      apiUrl,
      webOrigin: 'https://cocotta.pages.dev',
      ...FAST,
      log: quiet,
    });

    expect(problems).toEqual([
      'The API does not let https://cocotta.pages.dev read it (Access-Control-Allow-Origin: http://127.0.0.1:8080). Check CORS_ALLOWED_ORIGINS',
    ]);
  });

  // Cloud Run takes a moment to move the traffic, and meanwhile the previous revision answers.
  it.each([
    ['another origin', healthy('https://previous.pages.dev')()],
    ['another body', { ...healthy('https://cocotta.pages.dev')(), body: '{}' }],
    ['another status', { status: 404 }],
  ])('waits while the previous revision still answers with %s', async (_, previous) => {
    const web = 'https://cocotta.pages.dev';
    let calls = 0;
    const apiUrl = await api(() => {
      calls += 1;
      return calls < 3 ? previous : healthy(web)();
    });

    expect(await checkApi({ apiUrl, webOrigin: web, ...FAST, log: quiet })).toEqual([]);
    expect(calls).toBe(3);
  });
});

describe('checkMe', () => {
  const web = 'https://cocotta.pages.dev';
  const REFUSAL = '{"statusCode":401,"code":"AUTHORIZATION_MISSING"}';
  let server;

  afterEach(() => {
    server?.close();
  });

  async function check(respond) {
    server = await serve(respond);
    const problems = await checkMe({
      apiUrl: server.origin,
      webOrigin: web,
      ...FAST,
      log: quiet,
    });
    return { url: `${server.origin}/me`, problems };
  }

  const refuses = ({ status = 401, origin = web, body = REFUSAL } = {}) => ({
    status,
    headers: { 'content-type': 'application/json', 'access-control-allow-origin': origin },
    body,
  });

  it('passes when the guard refuses a request with no token, and the web can read it', async () => {
    const requests = [];
    const { problems } = await check((path, { method, headers }) => {
      requests.push({ path, method, origin: headers.origin, token: headers.authorization });
      return refuses();
    });

    expect(problems).toEqual([]);
    expect(requests).toEqual([{ path: '/me', method: 'GET', origin: web, token: undefined }]);
  });

  it('waits for an instance that is still starting', async () => {
    let calls = 0;
    const { problems } = await check(() => {
      calls += 1;
      return calls < 3 ? { status: 503 } : refuses();
    });

    expect(problems).toEqual([]);
    expect(calls).toBe(3);
  });

  // Cloud Run takes a moment to move the traffic, and the revision before M2 has no `/me`.
  it.each([
    ['a 404', { status: 404 }],
    ['a 401 that the web cannot read', { status: 401, body: REFUSAL }],
    ['a 401 with another body', refuses({ body: '{"statusCode":401}' })],
  ])('waits while the previous revision still answers with %s', async (_, previous) => {
    let calls = 0;
    const { problems } = await check(() => {
      calls += 1;
      return calls < 3 ? previous : refuses();
    });

    expect(problems).toEqual([]);
    expect(calls).toBe(3);
  });

  it('fails when the answer is wrong on every attempt, and names the last one', async () => {
    let calls = 0;
    const { url, problems } = await check(() => {
      calls += 1;
      return calls < FAST.attempts ? refuses({ status: 200 }) : { status: 404 };
    });

    expect(problems).toEqual([
      `The API answered 404 at ${url} to a request with no token, not 401`,
    ]);
    expect(calls).toBe(FAST.attempts);
  });

  it.each([200, 403, 404, 500])('fails when it answers %s', async (status) => {
    const { url, problems } = await check(() => refuses({ status }));

    expect(problems).toEqual([
      `The API answered ${String(status)} at ${url} to a request with no token, not 401`,
    ]);
  });

  it.each([
    ['the page of Cloud Run', '<html><title>401 Unauthorized</title></html>'],
    ['no body', ''],
    ['null', 'null'],
    ['another code', '{"statusCode":401,"code":"IDENTITY_TOKEN_INVALID"}'],
    ['the body of NestJS, with no code', '{"statusCode":401,"message":"Unauthorized"}'],
    ['another status in the body', '{"statusCode":403,"code":"AUTHORIZATION_MISSING"}'],
  ])('fails on a 401 with %s, which is not the refusal of our guard', async (_, body) => {
    const { url, problems } = await check(() => refuses({ body }));

    expect(problems).toEqual([
      `The API answered 401 at ${url} without ${REFUSAL}, so the guard of the API did not answer`,
    ]);
  });

  it('fails when CORS does not let the web read the refusal', async () => {
    const { problems } = await check(() => refuses({ origin: 'http://127.0.0.1:8080' }));

    expect(problems).toEqual([
      'The API does not let https://cocotta.pages.dev read /me (Access-Control-Allow-Origin: http://127.0.0.1:8080). Check CORS_ALLOWED_ORIGINS',
    ]);
  });

  it('fails when nothing answers', async () => {
    server = await serve(() => ({}));
    const apiUrl = server.origin;
    server.close();

    const problems = await checkMe({ apiUrl, webOrigin: web, ...FAST, log: quiet });

    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(new RegExp(`^The API did not answer at ${apiUrl}/me: `));
  });
});

describe('checkWeb', () => {
  const NEW = indexHtml('n3w-bu1ld');
  const OLD = indexHtml('0ld-bu1ld');
  const assets = assetPaths(NEW);
  const entry = '/assets/index-n3w-bu1ld.js';
  const policy = POLICY;
  let server;
  /** The path of every request that the site got, in order. */
  let requested;

  afterEach(() => {
    server?.close();
  });

  async function site(options) {
    const respond = pages(options);
    requested = [];
    server = await serve((path, request) => {
      requested.push(path);
      return respond(path, request);
    });
    return server.origin;
  }

  it('checks the routes of _headers and of the app', () => {
    expect(NO_CACHE_PATHS).toEqual([
      '/',
      '/index.html',
      '/sw.js',
      '/manifest.webmanifest',
      '/recetas',
    ]);
  });

  it('passes when / serves this build and every header is as _headers says', async () => {
    const webOrigin = await site({ builds: [NEW] });

    expect(await checkWeb({ webOrigin, assets, entry, policy, ...FAST, log: quiet })).toEqual([]);
  });

  it('waits while / still serves the previous build', async () => {
    const webOrigin = await site({ builds: [OLD, OLD, NEW] });

    expect(await checkWeb({ webOrigin, assets, entry, policy, ...FAST, log: quiet })).toEqual([]);
  });

  it('fails when / never serves this build', async () => {
    const webOrigin = await site({ builds: [OLD] });

    expect(await checkWeb({ webOrigin, assets, entry, policy, ...FAST, log: quiet })).toEqual([
      `${webOrigin}/ does not serve this build: it does not load /assets/index-n3w-bu1ld.js, /assets/index-n3w-bu1ld.css`,
    ]);
  });

  it.each([...NO_CACHE_PATHS, entry])(
    'waits while %s still comes with the Cache-Control of the previous deployment',
    async (path) => {
      const lines = [];
      const webOrigin = await site({ builds: [NEW], stale: { [path]: 2 } });

      expect(
        await checkWeb({
          webOrigin,
          assets,
          entry,
          policy,
          ...FAST,
          log: (line) => lines.push(line),
        }),
      ).toEqual([]);
      // Once each, after the attempt that found everything right.
      expect(lines).toEqual([
        `ok   ${webOrigin}/ serves this build`,
        ...NO_CACHE_PATHS.map((each) => `ok   ${each}: ${NO_CACHE}`),
        `ok   ${entry}: ${IMMUTABLE}`,
        'ok   each of them has the three security headers, once, and / has the policy of this build',
      ]);
    },
  );

  it('checks the three headers of ADR-0014', () => {
    expect(SECURITY_HEADERS).toEqual(SECURITY);
  });

  it.each([...NO_CACHE_PATHS.filter((path) => path !== '/index.html'), entry])(
    'fails when %s misses a security header',
    async (path) => {
      const body = path.startsWith('/assets/') ? '//' : NEW;
      const cache = path === entry ? IMMUTABLE : NO_CACHE;
      const webOrigin = await site({
        builds: [NEW],
        override: {
          [path]: {
            headers: { 'cache-control': cache, 'x-content-type-options': undefined },
            body,
          },
        },
      });

      // `/index.html` ends at `/`, so what `/` misses is missing there too.
      const named = path === '/' ? ['/', '/index.html'] : [path];
      expect(await checkWeb({ webOrigin, assets, entry, policy, ...FAST, log: quiet })).toEqual(
        named.map((each) => `${each} answered with X-Content-Type-Options: none, not nosniff`),
      );
    },
  );

  it.each([
    ['Content-Security-Policy', "frame-ancestors 'none'"],
    ['X-Content-Type-Options', 'nosniff'],
    ['Referrer-Policy', 'strict-origin-when-cross-origin'],
  ])('fails when %s comes twice, as when two places set it', async (name, value) => {
    const headers = { 'cache-control': NO_CACHE, [name.toLowerCase()]: [value, value] };
    const webOrigin = await site({ builds: [NEW], override: { '/sw.js': { headers } } });

    expect(await checkWeb({ webOrigin, assets, entry, policy, ...FAST, log: quiet })).toEqual([
      `/sw.js answered with ${name}: ${value}, ${value}, not ${value}`,
    ]);
  });

  it('names every header that is wrong in one file', async () => {
    const headers = { 'cache-control': 'max-age=3600', 'referrer-policy': 'no-referrer' };
    const webOrigin = await site({ builds: [NEW], override: { '/sw.js': { headers } } });

    expect(await checkWeb({ webOrigin, assets, entry, policy, ...FAST, log: quiet })).toEqual([
      `/sw.js answered with Cache-Control: max-age=3600, not ${NO_CACHE}`,
      '/sw.js answered with Referrer-Policy: no-referrer, not strict-origin-when-cross-origin',
    ]);
  });

  it('waits while / still serves the policy of another build', async () => {
    const other = indexHtml('n3w-bu1ld', { policy: policyFor('https://api.example.com') });
    const webOrigin = await site({ builds: [other, other, NEW, NEW] });

    expect(await checkWeb({ webOrigin, assets, entry, policy, ...FAST, log: quiet })).toEqual([]);
  });

  it.each([
    ['the policy of another build', { policy: policyFor('https://api.example.com') }],
    ['no policy', { policy: '' }],
  ])('fails when / serves the files of this build with %s', async (_, options) => {
    const webOrigin = await site({ builds: [indexHtml('n3w-bu1ld', options)] });

    expect(await checkWeb({ webOrigin, assets, entry, policy, ...FAST, log: quiet })).toEqual([
      `${webOrigin}/ does not carry the content security policy of this build in its <meta>`,
    ]);
  });

  it('fails when the build has no policy, before any request', async () => {
    const webOrigin = await site({ builds: [NEW] });

    expect(
      await checkWeb({ webOrigin, assets, entry, policy: undefined, ...FAST, log: quiet }),
    ).toEqual(['The index.html of this build has no content security policy in one <meta>']);
    expect(requested).toEqual([]);
  });

  it.each([
    'http://127.0.0.1:9099',
    'http://auth.example.com:9099',
    'http:',
    'localhost:9099',
    'https://localhost',
    '127.0.0.1:9099',
    'HTTP://LOCALHOST:9099',
    'https://[::1]',
    'https://[::1]:9099',
    '[::1]:9099',
    'https://0.0.0.0',
    '0.0.0.0:9099',
  ])('fails when the policy of the build names %s, before any request', async (source) => {
    const webOrigin = await site({ builds: [NEW] });

    expect(
      await checkWeb({
        webOrigin,
        assets,
        entry,
        policy: policyFor(`https://api.example.com ${source}`),
        ...FAST,
        log: quiet,
      }),
    ).toEqual([
      `The content security policy of this build names ${source}: a local address, as the one of the emulator, must not reach the public web (ADR-0014)`,
    ]);
    expect(requested).toEqual([]);
  });

  it('accepts a host that only contains those names', async () => {
    const other = policyFor('https://localhost.example.com https://http.example.com');
    const webOrigin = await site({ builds: [indexHtml('n3w-bu1ld', { policy: other })] });

    expect(
      await checkWeb({ webOrigin, assets, entry, policy: other, ...FAST, log: quiet }),
    ).toEqual([]);
  });

  it('fails when a header stays wrong on every attempt, and names the last value', async () => {
    const respond = pages({ builds: [NEW] });
    let asked = 0;
    server = await serve((path) => {
      if (path !== '/sw.js') return respond(path);
      asked += 1;
      return { headers: { ...SECURITY, 'cache-control': `max-age=${String(asked)}` } };
    });

    expect(
      await checkWeb({ webOrigin: server.origin, assets, entry, policy, ...FAST, log: quiet }),
    ).toEqual([
      `/sw.js answered with Cache-Control: max-age=${String(FAST.attempts)}, not ${NO_CACHE}`,
    ]);
    expect(asked).toBe(FAST.attempts);
  });

  it('fails when an asset gets both policies, as Pages does without `! Cache-Control`', async () => {
    const joined = `${NO_CACHE}, ${IMMUTABLE}`;
    const webOrigin = await site({
      builds: [NEW],
      override: { '/assets/index-n3w-bu1ld.js': { headers: { 'cache-control': joined } } },
    });

    expect(await checkWeb({ webOrigin, assets, entry, policy, ...FAST, log: quiet })).toEqual([
      `/assets/index-n3w-bu1ld.js answered with Cache-Control: ${joined}, not ${IMMUTABLE}`,
    ]);
  });

  it('fails when a file that keeps its name can be kept in a cache', async () => {
    const webOrigin = await site({
      builds: [NEW],
      override: { '/sw.js': { headers: { 'cache-control': 'max-age=3600' } } },
    });

    expect(await checkWeb({ webOrigin, assets, entry, policy, ...FAST, log: quiet })).toEqual([
      `/sw.js answered with Cache-Control: max-age=3600, not ${NO_CACHE}`,
    ]);
  });

  it('fails when a file is missing or has no header', async () => {
    const webOrigin = await site({
      builds: [NEW],
      override: { '/manifest.webmanifest': { status: 404 }, '/recetas': { body: NEW } },
    });

    expect(await checkWeb({ webOrigin, assets, entry, policy, ...FAST, log: quiet })).toEqual([
      '/manifest.webmanifest answered 404, not 200',
      `/recetas answered with Cache-Control: none, not ${NO_CACHE}`,
    ]);
  });

  it('fails when the build loads no hashed asset, because then nothing proves the new build', async () => {
    const webOrigin = await site({ builds: [NEW] });

    expect(await checkWeb({ webOrigin, assets: [], ...FAST, log: quiet })).toEqual([
      'The index.html of this build loads no file from /assets/',
    ]);
    // A later attempt would read the same index.html, so the check does not ask the site.
    expect(requested).toEqual([]);
  });

  it('checks the long cache on the entry script, not on a chunk preloaded before it', async () => {
    const html = indexHtml('n3w-bu1ld', { preload: true });
    const webOrigin = await site({
      builds: [html],
      override: { [entry]: { headers: { 'cache-control': NO_CACHE } } },
    });

    expect(
      await checkWeb({ webOrigin, assets: assetPaths(html), entry, policy, ...FAST, log: quiet }),
    ).toEqual([`${entry} answered with Cache-Control: ${NO_CACHE}, not ${IMMUTABLE}`]);
  });

  it('fails when the build has no entry script, because no asset is then sure to load', async () => {
    const webOrigin = await site({ builds: [NEW] });

    expect(
      await checkWeb({ webOrigin, assets, entry: undefined, policy, ...FAST, log: quiet }),
    ).toEqual(['The index.html of this build has no <script type="module"> from /assets/']);
    expect(requested).toEqual([]);
  });
});

describe('the script, as the workflow runs it', () => {
  let folder;
  let api;
  let web;

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'cocotta-deployment-'));
    web = await serve(pages({ builds: [indexHtml('n3w-bu1ld')] }));
    api = await serve((path) => ({
      status: path === '/me' ? 401 : 200,
      headers: { 'content-type': 'application/json', 'access-control-allow-origin': web.origin },
      body:
        path === '/me' ? '{"statusCode":401,"code":"AUTHORIZATION_MISSING"}' : '{"status":"ok"}',
    }));
    await writeFile(join(folder, 'service.json'), JSON.stringify(service({ url: api.origin })));
    await writeFile(join(folder, 'index.html'), indexHtml('n3w-bu1ld'));
  });

  afterEach(async () => {
    api.close();
    web.close();
    await rm(folder, { recursive: true, force: true });
  });

  const apiArgs = (revision, service = join(folder, 'service.json')) => [
    `--service=${service}`,
    `--revision=${revision}`,
    `--project=${PROJECT}`,
    `--web-origin=${web.origin}`,
  ];
  const webArgs = (index = join(folder, 'index.html')) => [
    `--web-origin=${web.origin}`,
    `--index=${index}`,
  ];

  it('checks the service and the API alone, as the job that deploys the API does', async () => {
    const { code, stdout } = await run(...apiArgs(REVISION));

    expect(code).toBe(0);
    expect(stdout).toContain(`ok   ${REVISION} is ready`);
    expect(stdout).toContain(`ok   ${api.origin}/health`);
    expect(stdout).toContain(`ok   ${api.origin}/me`);
    expect(stdout).toContain(`ok   the service signs in with ${PROJECT}`);
    expect(stdout).not.toContain('/assets/');
  });

  it('checks the web alone, as the job that deploys the web does', async () => {
    const { code, stdout } = await run(...webArgs());

    expect(code).toBe(0);
    expect(stdout).toContain('ok   /assets/index-n3w-bu1ld.js');
    expect(stdout).not.toContain('/health');
    expect(stdout).not.toContain('/me');
  });

  it('ends with 1 when the project of the service is not the one of --project', async () => {
    const args = apiArgs(REVISION).map((arg) =>
      arg.startsWith('--project=') ? '--project=another-project' : arg,
    );

    const { code, stderr } = await run(...args);

    expect(code).toBe(1);
    expect(stderr).toContain(`FIREBASE_PROJECT_ID of the service is "${PROJECT}"`);
  });

  it('ends with 1 when the build names the emulator', async () => {
    const path = join(folder, 'index.html');
    await writeFile(path, indexHtml('n3w-bu1ld', { policy: policyFor('http://127.0.0.1:9099') }));

    const { code, stderr } = await run(...webArgs(path));

    expect(code).toBe(1);
    expect(stderr).toContain('names http://127.0.0.1:9099');
  });

  it('checks everything at once', async () => {
    const { code, stdout } = await run(
      ...apiArgs(REVISION),
      `--index=${join(folder, 'index.html')}`,
    );

    expect(code).toBe(0);
    expect(stdout).toContain(`ok   ${api.origin}/health`);
    expect(stdout).toContain('ok   /assets/index-n3w-bu1ld.js');
  });

  it('ends with 1 and says why when the expected revision is another one', async () => {
    const { code, stderr } = await run(...apiArgs(PREVIOUS));

    expect(code).toBe(1);
    expect(stderr).toContain(`Revision ${PREVIOUS} is not ready`);
  });

  it.each([
    [[], '--web-origin; --service, --revision and --project, or --index'],
    [['--web-origin=https://cocotta.pages.dev'], '--service, --revision and --project, or --index'],
    [['--web-origin=https://cocotta.pages.dev', '--service=service.json'], '--revision; --project'],
    [
      ['--web-origin=https://cocotta.pages.dev', '--service=service.json', '--project=a-project'],
      '--revision',
    ],
    [
      [
        '--web-origin=https://cocotta.pages.dev',
        '--service=service.json',
        `--revision=${REVISION}`,
      ],
      '--project',
    ],
  ])('ends with 1 and names what is missing from %j', async (args, missing) => {
    const { code, stderr } = await run(...args);

    expect(code).toBe(1);
    expect(stderr).toContain(`Missing ${missing}.`);
  });

  it.each([
    ['--service', 'missing', 'ENOENT'],
    ['--service', 'a folder', 'EISDIR'],
    ['--index', 'missing', 'ENOENT'],
    ['--index', 'a folder', 'EISDIR'],
  ])(
    'ends with 1 and one line, not a stack, when the file of %s is %s',
    async (option, kind, reason) => {
      const path = kind === 'missing' ? join(folder, 'absent') : folder;
      const args = option === '--service' ? apiArgs(REVISION, path) : webArgs(path);

      const { code, stdout, stderr } = await run(...args);

      expect(code).toBe(1);
      expect(stderr).toBe(`Cannot read ${option}=${path} (${reason})\n`);
      expect(stdout).toBe('');
    },
  );

  it('ends with 1 and one line, not a stack, when the file of --service is not JSON', async () => {
    const path = join(folder, 'service.json');
    await writeFile(path, '{"status": {"url": ');

    const { code, stdout, stderr } = await run(...apiArgs(REVISION));

    expect(code).toBe(1);
    expect(stderr).toBe(`Cannot read --service=${path} (not JSON)\n`);
    expect(stdout).toBe('');
  });

  it('ends with 1 and says why, not a stack, when the file of --service is JSON but no service', async () => {
    await writeFile(join(folder, 'service.json'), 'null');

    const { code, stderr } = await run(...apiArgs(REVISION));

    expect(code).toBe(1);
    expect(stderr).toContain('The service has no URL');
    expect(stderr).not.toMatch(/^\s+at /m);
  });
});

describe('the address of the API, as the step that deploys it prints it', () => {
  let folder;

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'cocotta-api-url-'));
  });

  afterEach(async () => {
    await rm(folder, { recursive: true, force: true });
  });

  /** Runs the line of the workflow on a `service.json` with `content`, or on none. */
  async function printUrl(content) {
    const path = join(folder, 'service.json');
    if (content !== undefined) await writeFile(path, content);
    return { path, ...(await run('--print-url', `--service=${path}`)) };
  }

  it('prints the URL of the service and nothing else, for $GITHUB_OUTPUT', async () => {
    const { code, stdout, stderr } = await printUrl(JSON.stringify(service()));

    expect(code).toBe(0);
    expect(stdout).toBe('https://cocotta-api-123456789012.europe-west1.run.app\n');
    expect(stderr).toBe('');
  });

  const withUrl = (url) => JSON.stringify(service({ url }));
  const withoutUrl = JSON.stringify({ status: { latestReadyRevisionName: REVISION } });

  it.each([
    ['has no URL', withoutUrl, () => 'The service has no URL'],
    [
      'has an http:// URL',
      withUrl('http://cocotta-api.run.app'),
      () => 'The URL of the service is "http://cocotta-api.run.app", not an https:// URL',
    ],
    [
      'has a % in its URL, which GitHub would read as an escape',
      withUrl('http://cocotta-api.run.app/100%'),
      () => 'The URL of the service is "http://cocotta-api.run.app/100%25", not an https:// URL',
    ],
    ['is not JSON', '{"status":', (path) => `Cannot read --service=${path} (not JSON)`],
    ['does not exist', undefined, (path) => `Cannot read --service=${path} (ENOENT)`],
  ])(
    'ends with 1, an error for GitHub and no output when the file %s',
    async (_, content, problem) => {
      const { path, code, stdout, stderr } = await printUrl(content);

      expect(code).toBe(1);
      expect(stdout).toBe('');
      expect(stderr).toBe(`::error title=No address for the API::${problem(path)}\n`);
    },
  );

  it('ends with 1 and names what is missing without --service', async () => {
    const { code, stderr } = await run('--print-url');

    expect(code).toBe(1);
    expect(stderr).toContain('Missing --service.');
  });
});
