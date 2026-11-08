// Checks the demo right after a deploy (ADR-0007): the API and the web that people reach, not a
// model of them.
//
// - Cloud Run: the revision that this run created is the latest one, it is ready and it receives
//   all the traffic. So it replaced the previous revision.
// - The API answers `/health` to anyone, and lets the web read it through CORS.
// - Pages: `/` serves the build of this run, the files that keep their name between versions come
//   with `no-cache`, and a hashed asset with the long cache of `apps/web/public/_headers`.
//
// It reads what `gcloud run services describe --format=json` printed and the `index.html` of the
// build, and only sends GET requests. A Cloud Run instance can take a few seconds to start, and
// Pages a few more to serve a new deployment at its address, so those two are retried for about a
// minute before they fail. The rest is checked once.
import { readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { URL } from 'node:url';
import { parseArgs } from 'node:util';

export const NO_CACHE = 'no-cache';
export const IMMUTABLE = 'public, max-age=31536000, immutable';
/**
 * The files that keep their name between versions, and a route of the app, which Pages answers with
 * `index.html`. `/index.html` itself is sent to `/`, and the check reads where it ends.
 */
export const NO_CACHE_PATHS = ['/', '/index.html', '/sw.js', '/manifest.webmanifest', '/recetas'];
/** About a minute, for an instance that starts from zero and for Pages to switch deployments. */
const PATIENCE = { attempts: 12, delayMs: 5000 };
const REQUEST_TIMEOUT_MS = 20_000;

/** What is wrong with the service after this run deployed `revision`. */
export function judgeService(service, revision) {
  const status = service?.status ?? {};
  const problems = [];
  const created = status.latestCreatedRevisionName ?? 'none';
  const ready = status.latestReadyRevisionName ?? 'none';
  const traffic = Array.isArray(status.traffic) ? status.traffic : [];

  if (created !== revision) {
    problems.push(
      `The latest revision of the service is ${created}, not ${revision}, the one that this run deployed`,
    );
  }
  if (ready !== revision) {
    problems.push(`Revision ${revision} is not ready. The latest ready one is ${ready}`);
  }
  const share = (name) =>
    traffic
      .filter(({ revisionName }) => revisionName === name)
      .reduce((sum, { percent }) => sum + (percent ?? 0), 0);
  if (share(revision) !== 100) {
    const others = [...new Set(traffic.map(({ revisionName }) => revisionName))]
      .filter((name) => name !== revision && share(name) > 0)
      .map((name) => `${String(name)}: ${String(share(name))} %`);
    problems.push(
      `Revision ${revision} receives ${String(share(revision))} % of the traffic, not 100 %` +
        (others.length > 0 ? ` (${others.join(', ')})` : ''),
    );
  }
  if (typeof status.url !== 'string' || status.url === '') problems.push('The service has no URL');
  return problems;
}

/** The hashed files that `index.html` loads, which only this build has. */
export function assetPaths(indexHtml) {
  const found = [...indexHtml.matchAll(/\s(?:src|href)="(\/assets\/[^"?#]+)"/g)];
  return [...new Set(found.map(([, path]) => path))];
}

/** One GET, which never throws: a failed request comes back as `error`. */
async function get(url, headers = {}) {
  try {
    const response = await globalThis.fetch(url, {
      headers,
      signal: globalThis.AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    return { status: response.status, headers: response.headers, body: await response.text() };
  } catch (error) {
    return { error: error.cause?.message ?? error.message };
  }
}

/** Reads until `done` accepts the answer or the attempts run out, and returns the last answer. */
async function poll(read, done, { attempts, delayMs }) {
  let answer = await read();
  for (let left = attempts - 1; left > 0 && !done(answer); left -= 1) {
    await sleep(delayMs);
    answer = await read();
  }
  return answer;
}

/** `/health` answers 200 with `{"status":"ok"}` to anyone, and the web may read it. */
export async function checkApi({ apiUrl, webOrigin, attempts, delayMs, log = console.log }) {
  const url = new URL('/health', apiUrl).href;
  // A 5xx or no answer at all is what an instance that is still starting gives.
  const answer = await poll(
    () => get(url, { origin: webOrigin }),
    ({ error, status }) => error === undefined && status < 500,
    { attempts, delayMs },
  );

  if (answer.error !== undefined) return [`The API did not answer at ${url}: ${answer.error}`];
  if (answer.status === 401 || answer.status === 403) {
    return [
      `The API answered ${String(answer.status)} at ${url}: the service is not public ` +
        '(--no-invoker-iam-check, docs/despliegue.md)',
    ];
  }
  if (answer.status !== 200)
    return [`The API answered ${String(answer.status)} at ${url}, not 200`];

  const problems = [];
  let body;
  try {
    body = JSON.parse(answer.body);
  } catch {
    body = undefined;
  }
  if (body?.status !== 'ok') {
    problems.push(`The API answered 200 at ${url} without {"status":"ok"}`);
  }
  const allowed = answer.headers.get('access-control-allow-origin');
  if (allowed !== webOrigin) {
    problems.push(
      `The API does not let ${webOrigin} read it (Access-Control-Allow-Origin: ${allowed ?? 'none'}). ` +
        'Check CORS_ALLOWED_ORIGINS',
    );
  }
  if (problems.length === 0) log(`ok   ${url}: 200 {"status":"ok"}, readable from ${webOrigin}`);
  return problems;
}

/** One file of the site answers 200 with exactly this `Cache-Control`. */
async function checkCache(webOrigin, path, expected, log) {
  const answer = await get(new URL(path, webOrigin).href);
  if (answer.error !== undefined) return `${path} did not answer: ${answer.error}`;
  if (answer.status !== 200) return `${path} answered ${String(answer.status)}, not 200`;
  const value = answer.headers.get('cache-control');
  if (value !== expected) {
    return `${path} answered with Cache-Control: ${value ?? 'none'}, not ${expected}`;
  }
  log(`ok   ${path}: ${value}`);
  return undefined;
}

/** `/` serves this build, and the cache policy of `_headers` is the one that Pages applies. */
export async function checkWeb({ webOrigin, assets, attempts, delayMs, log = console.log }) {
  if (assets.length === 0) return ['The index.html of this build loads no file from /assets/'];

  const home = new URL('/', webOrigin).href;
  const notLoaded = ({ body }) => assets.filter((asset) => !(body ?? '').includes(`"${asset}"`));
  const answer = await poll(
    () => get(home),
    (current) => current.status === 200 && notLoaded(current).length === 0,
    { attempts, delayMs },
  );
  if (answer.error !== undefined) return [`${home} did not answer: ${answer.error}`];
  if (answer.status !== 200) return [`${home} answered ${String(answer.status)}, not 200`];
  if (notLoaded(answer).length > 0) {
    return [`${home} does not serve this build: it does not load ${notLoaded(answer).join(', ')}`];
  }
  log(`ok   ${home} serves this build`);

  // The entry script, which every visit loads, is the asset that matters most.
  const asset = assets.find((path) => path.endsWith('.js')) ?? assets[0];
  const problems = [];
  for (const path of NO_CACHE_PATHS) {
    problems.push(await checkCache(webOrigin, path, NO_CACHE, log));
  }
  problems.push(await checkCache(webOrigin, asset, IMMUTABLE, log));
  return problems.filter((problem) => problem !== undefined);
}

const USAGE = `Usage: node tools/check-deployment.mjs --web-origin=<https://….pages.dev>
  --service=<describe.json> --revision=<name>   the Cloud Run service and the API
  --index=<apps/web/dist/index.html>            the web on Pages
The workflow checks the API in the job that deployed it, and the web in its own job: give one of
the two groups, or both.`;

/** What is missing from the command line, if anything. */
function usageProblems(values) {
  const problems = [];
  if (!values['web-origin']) problems.push('--web-origin');
  if (!values.service && !values.index) problems.push('--service and --revision, or --index');
  if (values.service && !values.revision) problems.push('--revision');
  return problems;
}

async function main() {
  const { values } = parseArgs({
    options: {
      service: { type: 'string' },
      revision: { type: 'string' },
      'web-origin': { type: 'string' },
      index: { type: 'string' },
    },
  });
  const absent = usageProblems(values);
  if (absent.length > 0) {
    console.error(`Missing ${absent.join('; ')}.\n${USAGE}`);
    process.exitCode = 1;
    return;
  }

  const webOrigin = values['web-origin'];
  const problems = [];
  if (values.service) {
    const service = JSON.parse(readFileSync(values.service, 'utf8'));
    const found = judgeService(service, values.revision);
    if (found.length === 0) {
      console.log(`ok   ${values.revision} is ready and receives 100 % of the traffic`);
    }
    problems.push(...found);
    if (service.status?.url) {
      problems.push(...(await checkApi({ apiUrl: service.status.url, webOrigin, ...PATIENCE })));
    }
  }
  if (values.index) {
    const assets = assetPaths(readFileSync(values.index, 'utf8'));
    problems.push(...(await checkWeb({ webOrigin, assets, ...PATIENCE })));
  }

  if (problems.length > 0) {
    console.error('\nThe deployed demo is not what this run deployed (ADR-0007):');
    for (const problem of problems) console.error(`  ${problem}`);
    process.exitCode = 1;
  }
}

if (import.meta.main) await main();
