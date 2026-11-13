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
// build, and only sends GET requests. A Cloud Run instance can take a few seconds to start, Pages a
// few more to serve a new deployment at its address, and its edge can still answer a file as the
// previous deployment did after that (ADR-0007). So `/health` is retried, and so is the whole web:
// `/` with this build and every header, until all of them are right in the same attempt. What the
// two files say cannot change, so it is judged once. A retried check that keeps failing ends after
// about a minute when each attempt fails at once, and after about 5 minutes at worst, when each one
// waits for its time limit: 12 × 20 s + 11 × 5 s. An attempt on the web sends all its requests at
// the same time, so it also waits for one time limit at most. The `timeout-minutes` of each job
// bounds the whole step.
//
// With `--print-url`, it only prints the URL of the service, for the step that deploys the API to
// pass on to the build of the web.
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
/**
 * 55 s of waits, for an instance that starts from zero, and for Pages and its edge to switch
 * deployments.
 */
const PATIENCE = { attempts: 12, delayMs: 5000 };
/**
 * Long enough for the first request, which Cloud Run holds while an instance starts from zero.
 * Without a limit, a request that never gets an answer would wait for the 5 minutes of undici.
 */
const REQUEST_TIMEOUT_MS = 20_000;
const NO_URL = 'The service has no URL';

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
  if (typeof status.url !== 'string' || status.url === '') problems.push(NO_URL);
  return problems;
}

/**
 * The URL that the web will call: `status.url`, only as an `https://` URL on one line, which is
 * what Cloud Run gives. Stricter than `judgeService`, which also accepts the `http://` of Compose.
 */
export function serviceUrl(service) {
  const url = service?.status?.url;
  if (typeof url !== 'string' || url === '') return { problem: NO_URL };
  // A space or a control character, such as a new line, could write another line in $GITHUB_OUTPUT.
  if (!URL.canParse(url) || new URL(url).protocol !== 'https:' || /[\s\p{Cc}]/u.test(url)) {
    return { problem: `The URL of the service is ${JSON.stringify(url)}, not an https:// URL` };
  }
  return { url };
}

/** The hashed files that `index.html` loads, which only this build has. */
export function assetPaths(indexHtml) {
  const found = [...indexHtml.matchAll(/\s(?:src|href)="(\/assets\/[^"?#]+)"/g)];
  return [...new Set(found.map(([, path]) => path))];
}

/**
 * The entry script of the build, its `<script type="module">` from `/assets/`, which every visit
 * loads. A `modulepreload` link to another chunk does not count, wherever it is in the page.
 */
export function entryModule(indexHtml) {
  for (const [tag] of indexHtml.matchAll(/<script\s[^>]*>/g)) {
    const src = /\ssrc="(\/assets\/[^"?#]+)"/.exec(tag)?.[1];
    if (src !== undefined && /\stype="module"/.test(tag)) return src;
  }
  return undefined;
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

/**
 * What is wrong with the `answer` to `path`, if anything. It must be 200, with exactly `expected`
 * as its `Cache-Control`.
 */
function cacheProblem({ path, expected, answer }) {
  if (answer.error !== undefined) return `${path} did not answer: ${answer.error}`;
  if (answer.status !== 200) return `${path} answered ${String(answer.status)}, not 200`;
  const value = answer.headers.get('cache-control');
  if (value !== expected) {
    return `${path} answered with Cache-Control: ${value ?? 'none'}, not ${expected}`;
  }
  return undefined;
}

/**
 * `/` serves this build, and the cache policy of `_headers` is the one that Pages applies. `entry`
 * is the entry script, which every visit loads, so it is the asset that gets the long cache check.
 * Each attempt reads `/` and every one of those files again, and the problems are the ones of the
 * last attempt. An answer from the network cannot tell a stale copy from a lasting mistake, so all
 * of them are retried. What `index.html` lacks would be the same on every attempt, so it fails
 * before any request.
 */
export async function checkWeb({ webOrigin, assets, entry, attempts, delayMs, log = console.log }) {
  if (assets.length === 0) return ['The index.html of this build loads no file from /assets/'];
  if (entry === undefined) {
    return ['The index.html of this build has no <script type="module"> from /assets/'];
  }

  const home = new URL('/', webOrigin).href;
  const files = [
    ...NO_CACHE_PATHS.map((path) => ({ path, expected: NO_CACHE })),
    { path: entry, expected: IMMUTABLE },
  ];
  const notLoaded = ({ body }) => assets.filter((asset) => !(body ?? '').includes(`"${asset}"`));
  const servesBuild = (answer) => answer.status === 200 && notLoaded(answer).length === 0;
  // All at once, so that an attempt waits for one request time limit at most, as on the API.
  const read = async () => {
    const urls = [home, ...files.map(({ path }) => new URL(path, webOrigin).href)];
    const [homeAnswer, ...fileAnswers] = await Promise.all(urls.map((url) => get(url)));
    return {
      home: homeAnswer,
      files: files.map((file, index) => ({ ...file, answer: fileAnswers[index] })),
    };
  };
  const last = await poll(
    read,
    (site) =>
      servesBuild(site.home) && site.files.every((file) => cacheProblem(file) === undefined),
    { attempts, delayMs },
  );

  const answer = last.home;
  if (answer.error !== undefined) return [`${home} did not answer: ${answer.error}`];
  if (answer.status !== 200) return [`${home} answered ${String(answer.status)}, not 200`];
  if (notLoaded(answer).length > 0) {
    return [`${home} does not serve this build: it does not load ${notLoaded(answer).join(', ')}`];
  }
  log(`ok   ${home} serves this build`);

  const problems = [];
  for (const file of last.files) {
    const problem = cacheProblem(file);
    if (problem === undefined) log(`ok   ${file.path}: ${file.expected}`);
    else problems.push(problem);
  }
  return problems;
}

const USAGE = `Usage: node tools/check-deployment.mjs --web-origin=<https://….pages.dev>
  --service=<describe.json> --revision=<name>   the Cloud Run service and the API
  --index=<apps/web/dist/index.html>            the web on Pages
The workflow checks the API in the job that deployed it, and the web in its own job: give one of
the two groups, or both.
   or: node tools/check-deployment.mjs --print-url --service=<describe.json>
prints status.url of the service, only when it is an https:// URL.`;

/** What is missing from the command line, if anything. */
function usageProblems(values) {
  if (values['print-url']) return values.service ? [] : ['--service'];
  const problems = [];
  if (!values['web-origin']) problems.push('--web-origin');
  if (!values.service && !values.index) problems.push('--service and --revision, or --index');
  if (values.service && !values.revision) problems.push('--revision');
  return problems;
}

/** The text of a file named on the command line, or why it cannot be read, in one line. */
function readInput(option, path) {
  try {
    return { text: readFileSync(path, 'utf8') };
  } catch (error) {
    return { problem: `Cannot read ${option}=${path} (${error.code ?? error.message})` };
  }
}

/** The service that `--service` names, or why it cannot be read, in one line. */
function readService(path) {
  const { text, problem } = readInput('--service', path);
  if (problem !== undefined) return { problem };
  try {
    return { service: JSON.parse(text) };
  } catch {
    // Without the message of the parser, which quotes the file and can take several lines.
    return { problem: `Cannot read --service=${path} (not JSON)` };
  }
}

/** GitHub reads `%` as an escape, and a carriage return or a new line as the end of the text. */
const escapeAnnotation = (text) =>
  text.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');

/**
 * Only the URL on stdout, which the step writes to `$GITHUB_OUTPUT`. Otherwise an error for GitHub
 * on stderr, nothing on stdout, and 1, so that the step fails before writing anything.
 */
function printUrl(path) {
  const read = readService(path);
  const { url, problem } = read.problem === undefined ? serviceUrl(read.service) : read;
  if (problem !== undefined) {
    console.error(`::error title=No address for the API::${escapeAnnotation(problem)}`);
    process.exitCode = 1;
    return;
  }
  console.log(url);
}

async function main() {
  const { values } = parseArgs({
    options: {
      service: { type: 'string' },
      revision: { type: 'string' },
      'web-origin': { type: 'string' },
      index: { type: 'string' },
      'print-url': { type: 'boolean' },
    },
  });
  const absent = usageProblems(values);
  if (absent.length > 0) {
    console.error(`Missing ${absent.join('; ')}.\n${USAGE}`);
    process.exitCode = 1;
    return;
  }
  if (values['print-url']) {
    printUrl(values.service);
    return;
  }

  // Every file first, so that a wrong one fails at once, before any request.
  const serviceFile = values.service ? readService(values.service) : undefined;
  const indexFile = values.index ? readInput('--index', values.index) : undefined;
  const unreadable = [serviceFile?.problem, indexFile?.problem].filter(
    (problem) => problem !== undefined,
  );
  if (unreadable.length > 0) {
    for (const problem of unreadable) console.error(problem);
    process.exitCode = 1;
    return;
  }

  const webOrigin = values['web-origin'];
  const problems = [];
  if (serviceFile) {
    const { service } = serviceFile;
    const found = judgeService(service, values.revision);
    if (found.length === 0) {
      console.log(`ok   ${values.revision} is ready and receives 100 % of the traffic`);
    }
    problems.push(...found);
    const apiUrl = service?.status?.url;
    if (apiUrl) problems.push(...(await checkApi({ apiUrl, webOrigin, ...PATIENCE })));
  }
  if (indexFile) {
    const html = indexFile.text;
    const build = { assets: assetPaths(html), entry: entryModule(html) };
    problems.push(...(await checkWeb({ webOrigin, ...build, ...PATIENCE })));
  }

  if (problems.length > 0) {
    console.error('\nThe deployed demo is not what this run deployed (ADR-0007):');
    for (const problem of problems) console.error(`  ${problem}`);
    process.exitCode = 1;
  }
}

if (import.meta.main) await main();
