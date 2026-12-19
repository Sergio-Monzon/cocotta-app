// Checks the demo right after a deploy (ADR-0007): the API and the web that people reach, not a
// model of them.
//
// - Cloud Run: the revision that this run created is the latest one, it is ready and it receives
//   all the traffic. So it replaced the previous revision. It signs people in with the project of
//   `--project`, takes `DATABASE_URL` from the secret of the pooled connection, has no Auth emulator
//   (ADR-0011), and keeps the photos in the European storage, with its key from a secret (ADR-0016).
// - The API answers `/health` to anyone, refuses `/me` with no token, and lets the web read both
//   answers through CORS.
// - Pages: `/` serves the build of this run, with its content security policy, which never names
//   the emulator. The files that keep their name between versions come with `no-cache`, a hashed
//   asset with the long cache of `apps/web/public/_headers`, and all of them with the three security
//   headers, once each (ADR-0014).
//
// It reads what `gcloud run services describe --format=json` printed and the `index.html` of the
// build, and only sends GET requests. A Cloud Run instance can take a few seconds to start, Pages a
// few more to serve a new deployment at its address, and its edge can still answer a file as the
// previous deployment did after that (ADR-0007). Cloud Run also takes a moment to move the traffic,
// and meanwhile the previous revision answers. So `/health` and `/me` are retried until each answer
// is right, and so is the whole web: `/` with this build and every header, all in the same attempt.
// What the two files say cannot change, so it is judged once, and neither can waiting make a service
// public, so a 401 or a 403 of `/health` is the last answer. A retried check that keeps failing
// ends after about a minute when each attempt fails at once, and after about 5 minutes at worst,
// when each one waits for its time limit: 12 × 20 s + 11 × 5 s. The two checks of the API run at the
// same time, and an attempt on the web sends all its requests at once, so neither waits longer. The
// `timeout-minutes` of each job bounds the whole step.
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
/** The headers that every file of the web carries, as `apps/web/public/_headers` sets them. */
export const SECURITY_HEADERS = {
  'content-security-policy': "frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
};
/** The secret of the pooled connection of Neon. The direct one is only for the migrations. */
const DATABASE_SECRET = 'cocotta-database-url-pooled';
/** The key that stores and deletes the photos in R2, in its bucket alone (ADR-0016). */
const PHOTO_STORAGE_SECRET = 'cocotta-photo-storage-key';
/** Where R2 serves a bucket that stays in the European Union. The other addresses do not find it. */
const EUROPEAN_STORAGE = /^https:\/\/[0-9a-f]{32}\.eu\.r2\.cloudflarestorage\.com$/;
const EMULATOR_VARIABLE = 'FIREBASE_AUTH_EMULATOR_HOST';
/** What the guard of the API answers to a request with no `Authorization` header (ADR-0011). */
const NO_TOKEN = { statusCode: 401, code: 'AUTHORIZATION_MISSING' };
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
 * What is wrong with the environment that this run gave the service: the project whose accounts it
 * trusts, the secret of its database, and no Auth emulator. A variable is judged by every place that
 * sets it, in any container. The value of `DATABASE_URL` holds a password, so it is never repeated.
 */
export function judgeSettings(service, project) {
  const containers = service?.spec?.template?.spec?.containers ?? [];
  const variables = containers.flatMap(({ env }) => env ?? []);
  const named = (name) => variables.filter((variable) => variable.name === name);
  const problems = [];

  if (named(EMULATOR_VARIABLE).length > 0) {
    problems.push(
      `The service has ${EMULATOR_VARIABLE}, with which the API would accept unsigned tokens. ` +
        'It must not exist there, not even empty (ADR-0011)',
    );
  }

  const projects = named('FIREBASE_PROJECT_ID');
  if (projects.length === 0) problems.push('The service has no FIREBASE_PROJECT_ID');
  for (const { value } of projects.filter((variable) => variable.value !== project)) {
    const found = value === undefined ? 'not a plain value' : JSON.stringify(value);
    problems.push(`FIREBASE_PROJECT_ID of the service is ${found}, and it must be ${project}`);
  }

  const databases = named('DATABASE_URL');
  if (databases.length === 0) problems.push('The service has no DATABASE_URL');
  for (const { valueFrom } of databases) {
    const secret = valueFrom?.secretKeyRef?.name;
    if (secret === undefined) {
      problems.push(
        'DATABASE_URL of the service does not come from a secret: it must be a reference to ' +
          DATABASE_SECRET,
      );
    } else if (secret !== DATABASE_SECRET) {
      problems.push(
        `DATABASE_URL of the service comes from the secret ${JSON.stringify(secret)}, not from ${DATABASE_SECRET}`,
      );
    }
  }
  return problems;
}

/**
 * What is wrong with where the service keeps the photos (ADR-0016): the European address of R2, and its
 * key from the secret. The value of the key is never repeated.
 */
export function judgePhotoStorage(service) {
  const containers = service?.spec?.template?.spec?.containers ?? [];
  const variables = containers.flatMap(({ env }) => env ?? []);
  const named = (name) => variables.filter((variable) => variable.name === name);
  const problems = [];

  const endpoints = named('PHOTO_STORAGE_ENDPOINT');
  if (endpoints.length === 0) problems.push('The service has no PHOTO_STORAGE_ENDPOINT');
  for (const { value } of endpoints) {
    if (typeof value === 'string' && EUROPEAN_STORAGE.test(value)) continue;
    const found = value === undefined ? 'not a plain value' : JSON.stringify(value);
    problems.push(
      `PHOTO_STORAGE_ENDPOINT of the service is ${found}, and it must be the European address of R2, ` +
        'as in https://<account>.eu.r2.cloudflarestorage.com (ADR-0016)',
    );
  }

  const keys = named('PHOTO_STORAGE_SECRET_KEY');
  if (keys.length === 0) problems.push('The service has no PHOTO_STORAGE_SECRET_KEY');
  if (keys.some(({ valueFrom }) => valueFrom?.secretKeyRef?.name !== PHOTO_STORAGE_SECRET)) {
    problems.push(
      `PHOTO_STORAGE_SECRET_KEY of the service does not come from the secret ${PHOTO_STORAGE_SECRET}`,
    );
  }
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

/**
 * The content security policy of the page, which the build writes in a `<meta>` (ADR-0014).
 * Nothing when it has none or more than one: a browser applies all of them together.
 */
export function contentPolicy(indexHtml) {
  const policies = [...indexHtml.matchAll(/<meta\s[^>]*>/gi)]
    .filter(([tag]) => /\shttp-equiv="Content-Security-Policy"/i.test(tag))
    .map(([tag]) => /\scontent="([^"]*)"/i.exec(tag)?.[1]);
  return policies.length === 1 && policies[0] ? policies[0] : undefined;
}

/**
 * A source of a policy that only a build for local use names: the emulator, which is always on
 * `http:`, and anything on the machine of the visitor.
 */
const LOCAL_HOST = String.raw`(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])`;
const LOCAL_SOURCE = new RegExp(`^http:|^(?:[a-z]+://)?${LOCAL_HOST}(?:[:/]|$)`, 'i');

function localSources(policy) {
  return policy.split(/[\s;]+/).filter((source) => LOCAL_SOURCE.test(source));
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

/**
 * Asks the API as the web would, until `problemsOf` finds nothing wrong with the answer, and returns
 * what it finds in the last one. No answer or a 5xx may come from an instance that is starting, and
 * any other wrong answer from the previous revision. An answer that `isFinal` accepts is the last
 * one, because waiting cannot change it.
 */
async function askApi(url, problemsOf, { webOrigin, attempts, delayMs, isFinal = () => false }) {
  const answer = await poll(
    () => get(url, { origin: webOrigin }),
    (each) => problemsOf(each).length === 0 || isFinal(each),
    { attempts, delayMs },
  );
  return problemsOf(answer);
}

/** The body as JSON, or `undefined` when it is not. */
function jsonOf({ body }) {
  try {
    return JSON.parse(body);
  } catch {
    return undefined;
  }
}

/** Why the web cannot read the answer, if it cannot. `what` names the answer in the message. */
function corsProblem({ headers }, webOrigin, what) {
  const allowed = headers.get('access-control-allow-origin');
  if (allowed === webOrigin) return undefined;
  return (
    `The API does not let ${webOrigin} read ${what} ` +
    `(Access-Control-Allow-Origin: ${allowed ?? 'none'}). Check CORS_ALLOWED_ORIGINS`
  );
}

/** `/health` answers 200 with `{"status":"ok"}` to anyone, and the web may read it. */
export async function checkApi({ apiUrl, webOrigin, attempts, delayMs, log = console.log }) {
  const url = new URL('/health', apiUrl).href;
  const problems = await askApi(url, (answer) => healthProblems({ url, webOrigin, answer }), {
    webOrigin,
    attempts,
    delayMs,
    isFinal: notPublic,
  });
  if (problems.length === 0) log(`ok   ${url}: 200 {"status":"ok"}, readable from ${webOrigin}`);
  return problems;
}

/** The refusal of Cloud Run itself, for the whole service and not for one revision. */
const notPublic = ({ status }) => status === 401 || status === 403;

/** What is wrong with the `answer` of `/health`. */
function healthProblems({ url, webOrigin, answer }) {
  if (answer.error !== undefined) return [`The API did not answer at ${url}: ${answer.error}`];
  if (notPublic(answer)) {
    return [
      `The API answered ${String(answer.status)} at ${url}: the service is not public ` +
        '(--no-invoker-iam-check, docs/despliegue.md)',
    ];
  }
  if (answer.status !== 200)
    return [`The API answered ${String(answer.status)} at ${url}, not 200`];

  const problems = [];
  if (jsonOf(answer)?.status !== 'ok') {
    problems.push(`The API answered 200 at ${url} without {"status":"ok"}`);
  }
  const unreadable = corsProblem(answer, webOrigin, 'it');
  if (unreadable !== undefined) problems.push(unreadable);
  return problems;
}

/**
 * `/me` with no token answers the 401 of our guard, and the web may read its code. The body tells
 * it from a 401 of Cloud Run itself, which never reaches the API.
 */
export async function checkMe({ apiUrl, webOrigin, attempts, delayMs, log = console.log }) {
  const url = new URL('/me', apiUrl).href;
  const problems = await askApi(url, (answer) => refusalProblems({ url, webOrigin, answer }), {
    webOrigin,
    attempts,
    delayMs,
  });
  if (problems.length === 0) log(`ok   ${url}: 401 ${NO_TOKEN.code} with no token`);
  return problems;
}

/** What is wrong with the `answer` of `/me` to a request with no token. */
function refusalProblems({ url, webOrigin, answer }) {
  if (answer.error !== undefined) return [`The API did not answer at ${url}: ${answer.error}`];
  if (answer.status !== NO_TOKEN.statusCode) {
    return [
      `The API answered ${String(answer.status)} at ${url} to a request with no token, not 401`,
    ];
  }

  const problems = [];
  const body = jsonOf(answer);
  if (body?.statusCode !== NO_TOKEN.statusCode || body.code !== NO_TOKEN.code) {
    problems.push(
      `The API answered 401 at ${url} without ${JSON.stringify(NO_TOKEN)}, so the guard of the API did not answer`,
    );
  }
  const unreadable = corsProblem(answer, webOrigin, '/me');
  if (unreadable !== undefined) problems.push(unreadable);
  return problems;
}

/** The name of a header as people write it, as in `Cache-Control`. */
const titled = (name) => name.replace(/(^|-)[a-z]/g, (letter) => letter.toUpperCase());

/**
 * What is wrong with the `answer` to `path`. It must be 200, with exactly `expected` as its
 * `Cache-Control` and each security header once: `fetch` joins the values of a repeated header with
 * a comma, so a second one never equals the value expected.
 */
function fileProblems({ path, expected, answer }) {
  if (answer.error !== undefined) return [`${path} did not answer: ${answer.error}`];
  if (answer.status !== 200) return [`${path} answered ${String(answer.status)}, not 200`];
  return Object.entries({ 'cache-control': expected, ...SECURITY_HEADERS })
    .map(([name, wanted]) => ({ name, wanted, value: answer.headers.get(name) }))
    .filter(({ wanted, value }) => value !== wanted)
    .map(
      ({ name, wanted, value }) =>
        `${path} answered with ${titled(name)}: ${value ?? 'none'}, not ${wanted}`,
    );
}

/**
 * `/` serves this build with its `policy`, and the headers of `_headers` are the ones that Pages
 * sends. `entry` is the entry script, which every visit loads, so it is the asset that gets the long
 * cache check. Each attempt reads `/` and every one of those files again, and the problems are the
 * ones of the last attempt. An answer from the network cannot tell a stale copy from a lasting
 * mistake, so all of them are retried. What is wrong in `index.html` would be the same on every
 * attempt, so it fails before any request.
 */
export async function checkWeb({
  webOrigin,
  assets,
  entry,
  policy,
  attempts,
  delayMs,
  log = console.log,
}) {
  if (assets.length === 0) return ['The index.html of this build loads no file from /assets/'];
  if (entry === undefined) {
    return ['The index.html of this build has no <script type="module"> from /assets/'];
  }
  if (policy === undefined) {
    return ['The index.html of this build has no content security policy in one <meta>'];
  }
  const local = localSources(policy);
  if (local.length > 0) {
    return [
      `The content security policy of this build names ${local.join(', ')}: a local address, as the ` +
        'one of the emulator, must not reach the public web (ADR-0014)',
    ];
  }

  const home = new URL('/', webOrigin).href;
  const files = [
    ...NO_CACHE_PATHS.map((path) => ({ path, expected: NO_CACHE })),
    { path: entry, expected: IMMUTABLE },
  ];
  const notLoaded = ({ body }) => assets.filter((asset) => !(body ?? '').includes(`"${asset}"`));
  const servesPolicy = ({ body }) => contentPolicy(body ?? '') === policy;
  const servesBuild = (answer) =>
    answer.status === 200 && notLoaded(answer).length === 0 && servesPolicy(answer);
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
    (site) => servesBuild(site.home) && site.files.every((file) => fileProblems(file).length === 0),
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
  if (!servesPolicy(answer)) {
    problems.push(`${home} does not carry the content security policy of this build in its <meta>`);
  }
  for (const file of last.files) {
    const found = fileProblems(file);
    if (found.length === 0) log(`ok   ${file.path}: ${file.expected}`);
    problems.push(...found);
  }
  if (problems.length === 0) {
    log(
      'ok   each of them has the three security headers, once, and / has the policy of this build',
    );
  }
  return problems;
}

const USAGE = `Usage: node tools/check-deployment.mjs --web-origin=<https://….pages.dev>
  --service=<describe.json> --revision=<name> --project=<project id>
                                       the Cloud Run service, with the project of Google Cloud whose
                                       accounts it signs in, and the API
  --index=<apps/web/dist/index.html>   the web on Pages
The workflow checks the API in the job that deployed it, and the web in its own job: give one of
the two groups, or both.
   or: node tools/check-deployment.mjs --print-url --service=<describe.json>
prints status.url of the service, only when it is an https:// URL.`;

/** What is missing from the command line, if anything. */
function usageProblems(values) {
  if (values['print-url']) return values.service ? [] : ['--service'];
  const problems = [];
  if (!values['web-origin']) problems.push('--web-origin');
  if (!values.service && !values.index) {
    problems.push('--service, --revision and --project, or --index');
  }
  if (values.service && !values.revision) problems.push('--revision');
  if (values.service && !values.project) problems.push('--project');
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
      project: { type: 'string' },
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
    const wrongSettings = [
      ...judgeSettings(service, values.project),
      ...judgePhotoStorage(service),
    ];
    if (wrongSettings.length === 0) {
      console.log(
        `ok   the service signs in with ${values.project}, reads DATABASE_URL from ` +
          `${DATABASE_SECRET}, keeps the photos in the European storage and has no emulator`,
      );
    }
    problems.push(...found, ...wrongSettings);
    const apiUrl = service?.status?.url;
    if (apiUrl) {
      const api = { apiUrl, webOrigin, ...PATIENCE };
      problems.push(...(await Promise.all([checkApi(api), checkMe(api)])).flat());
    }
  }
  if (indexFile) {
    const html = indexFile.text;
    const build = {
      assets: assetPaths(html),
      entry: entryModule(html),
      policy: contentPolicy(html),
    };
    problems.push(...(await checkWeb({ webOrigin, ...build, ...PATIENCE })));
  }

  if (problems.length > 0) {
    console.error('\nThe deployed demo is not what this run deployed (ADR-0007):');
    for (const problem of problems) console.error(`  ${problem}`);
    process.exitCode = 1;
  }
}

if (import.meta.main) await main();
