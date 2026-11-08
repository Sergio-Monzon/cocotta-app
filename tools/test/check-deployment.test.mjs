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
  checkWeb,
  IMMUTABLE,
  judgeService,
  NO_CACHE,
  NO_CACHE_PATHS,
} from '../check-deployment.mjs';

const SCRIPT = join(import.meta.dirname, '..', 'check-deployment.mjs');
const REVISION = 'cocotta-api-1a2b3c4-12-1';
const PREVIOUS = 'cocotta-api-9f8e7d6-11-1';
/** Short waits, so that a test of a failure does not take a minute. */
const FAST = { attempts: 3, delayMs: 5 };
const quiet = () => undefined;

/** The `index.html` of a build, as Vite writes it, trimmed. */
function indexHtml(hash) {
  return `<!doctype html>
<html lang="es">
  <head>
    <link rel="icon" href="/favicon.ico" sizes="32x32" />
    <script src="/theme.js"></script>
    <script type="module" crossorigin src="/assets/index-${hash}.js"></script>
    <link rel="stylesheet" crossorigin href="/assets/index-${hash}.css">
  <link rel="manifest" href="/manifest.webmanifest"><script id="vite-plugin-pwa:register-sw" src="/registerSW.js"></script></head>
  <body><div id="root"></div></body>
</html>
`;
}

/** What `gcloud run services describe --format=json` prints, reduced to what the check reads. */
function service({ created = REVISION, ready = REVISION, traffic, url } = {}) {
  return {
    apiVersion: 'serving.knative.dev/v1',
    kind: 'Service',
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

/**
 * Pages as `_headers` and its documentation describe it: every file outside `/assets` with
 * `no-cache`, the hashed assets kept for a year, `/index.html` sent to `/`, and any route of the app
 * answered with `index.html`. `builds` is what `/` serves on each request, the last one repeated.
 */
function pages({ builds, override = {} }) {
  let served = 0;
  return (path) => {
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

describe('assetPaths', () => {
  it('reads the hashed files that index.html loads, once each', () => {
    const html = `${indexHtml('DOu6-DF4')}<link rel="modulepreload" href="/assets/index-DOu6-DF4.js">`;

    expect(assetPaths(html)).toEqual(['/assets/index-DOu6-DF4.js', '/assets/index-DOu6-DF4.css']);
  });

  it('reads nothing from a page without assets', () => {
    expect(assetPaths('<html><script src="/theme.js"></script></html>')).toEqual([]);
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

  it('fails when the service is not public, and says how to make it public', async () => {
    const apiUrl = await api(() => ({ status: 403, body: 'Forbidden' }));

    const problems = await checkApi({
      apiUrl,
      webOrigin: 'https://x.pages.dev',
      ...FAST,
      log: quiet,
    });

    expect(problems).toEqual([
      `The API answered 403 at ${apiUrl}/health: the service is not public (--no-invoker-iam-check, docs/despliegue.md)`,
    ]);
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
});

describe('checkWeb', () => {
  const NEW = indexHtml('n3w-bu1ld');
  const OLD = indexHtml('0ld-bu1ld');
  const assets = assetPaths(NEW);
  let server;

  afterEach(() => {
    server?.close();
  });

  async function site(options) {
    server = await serve(pages(options));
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

    expect(await checkWeb({ webOrigin, assets, ...FAST, log: quiet })).toEqual([]);
  });

  it('waits while / still serves the previous build', async () => {
    const webOrigin = await site({ builds: [OLD, OLD, NEW] });

    expect(await checkWeb({ webOrigin, assets, ...FAST, log: quiet })).toEqual([]);
  });

  it('fails when / never serves this build', async () => {
    const webOrigin = await site({ builds: [OLD] });

    expect(await checkWeb({ webOrigin, assets, ...FAST, log: quiet })).toEqual([
      `${webOrigin}/ does not serve this build: it does not load /assets/index-n3w-bu1ld.js, /assets/index-n3w-bu1ld.css`,
    ]);
  });

  it('fails when an asset gets both policies, as Pages does without `! Cache-Control`', async () => {
    const joined = `${NO_CACHE}, ${IMMUTABLE}`;
    const webOrigin = await site({
      builds: [NEW],
      override: { '/assets/index-n3w-bu1ld.js': { headers: { 'cache-control': joined } } },
    });

    expect(await checkWeb({ webOrigin, assets, ...FAST, log: quiet })).toEqual([
      `/assets/index-n3w-bu1ld.js answered with Cache-Control: ${joined}, not ${IMMUTABLE}`,
    ]);
  });

  it('fails when a file that keeps its name can be kept in a cache', async () => {
    const webOrigin = await site({
      builds: [NEW],
      override: { '/sw.js': { headers: { 'cache-control': 'max-age=3600' } } },
    });

    expect(await checkWeb({ webOrigin, assets, ...FAST, log: quiet })).toEqual([
      `/sw.js answered with Cache-Control: max-age=3600, not ${NO_CACHE}`,
    ]);
  });

  it('fails when a file is missing or has no header', async () => {
    const webOrigin = await site({
      builds: [NEW],
      override: { '/manifest.webmanifest': { status: 404 }, '/recetas': { body: NEW } },
    });

    expect(await checkWeb({ webOrigin, assets, ...FAST, log: quiet })).toEqual([
      '/manifest.webmanifest answered 404, not 200',
      `/recetas answered with Cache-Control: none, not ${NO_CACHE}`,
    ]);
  });

  it('fails when the build loads no hashed asset, because then nothing proves the new build', async () => {
    const webOrigin = await site({ builds: [NEW] });

    expect(await checkWeb({ webOrigin, assets: [], ...FAST, log: quiet })).toEqual([
      'The index.html of this build loads no file from /assets/',
    ]);
  });
});

describe('the script, as the workflow runs it', () => {
  let folder;
  let api;
  let web;

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'cocotta-deployment-'));
    web = await serve(pages({ builds: [indexHtml('n3w-bu1ld')] }));
    api = await serve(() => ({
      headers: { 'content-type': 'application/json', 'access-control-allow-origin': web.origin },
      body: '{"status":"ok"}',
    }));
    await writeFile(join(folder, 'service.json'), JSON.stringify(service({ url: api.origin })));
    await writeFile(join(folder, 'index.html'), indexHtml('n3w-bu1ld'));
  });

  afterEach(async () => {
    api.close();
    web.close();
    await rm(folder, { recursive: true, force: true });
  });

  async function run(...args) {
    try {
      const { stdout, stderr } = await promisify(execFile)(process.execPath, [SCRIPT, ...args]);
      return { code: 0, stdout, stderr };
    } catch (error) {
      return { code: error.code, stdout: error.stdout, stderr: error.stderr };
    }
  }

  const apiArgs = (revision) => [
    `--service=${join(folder, 'service.json')}`,
    `--revision=${revision}`,
    `--web-origin=${web.origin}`,
  ];
  const webArgs = () => [`--web-origin=${web.origin}`, `--index=${join(folder, 'index.html')}`];

  it('checks the service and the API alone, as the job that deploys the API does', async () => {
    const { code, stdout } = await run(...apiArgs(REVISION));

    expect(code).toBe(0);
    expect(stdout).toContain(`ok   ${REVISION} is ready`);
    expect(stdout).toContain(`ok   ${api.origin}/health`);
    expect(stdout).not.toContain('/assets/');
  });

  it('checks the web alone, as the job that deploys the web does', async () => {
    const { code, stdout } = await run(...webArgs());

    expect(code).toBe(0);
    expect(stdout).toContain('ok   /assets/index-n3w-bu1ld.js');
    expect(stdout).not.toContain('/health');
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
    [[], '--web-origin; --service and --revision, or --index'],
    [['--web-origin=https://cocotta.pages.dev'], '--service and --revision, or --index'],
    [['--web-origin=https://cocotta.pages.dev', '--service=service.json'], '--revision'],
  ])('ends with 1 and names what is missing from %j', async (args, missing) => {
    const { code, stderr } = await run(...args);

    expect(code).toBe(1);
    expect(stderr).toContain(`Missing ${missing}.`);
  });
});
