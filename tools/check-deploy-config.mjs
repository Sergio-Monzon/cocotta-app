// Decides whether a push to `main` can deploy the demo (ADR-0007), before anything reaches a cloud.
//
// The deploy reads repository variables and two secrets, which the PO creates once by following
// `docs/despliegue.md`. With none of them, this repository is not set up for a deploy yet: the job
// is skipped, with a notice on the run and in its summary, as Snyk is without its token. With only
// some, someone started the setup and missed a step: it fails and names each missing one. A value
// with another shape fails too, here, and not halfway through the deploy.
//
// The workflow passes the variables as they are, and for the token of Cloudflare only whether it exists,
// never its value. None of the variables is a secret, so a message repeats the value, except a DSN, the web
// key and the id of the key of the photos, which this script never repeats: R2 shows that one beside
// the secret one, and someone can paste the wrong one.
import { appendFileSync } from 'node:fs';

/** The settings that every deploy needs, in the order of the guide. The last one is the secret. */
export const SETTINGS = [
  'GCP_PROJECT_ID',
  'GCP_WORKLOAD_IDENTITY_PROVIDER',
  'GCP_DEPLOY_SERVICE_ACCOUNT',
  'GCP_RUNTIME_SERVICE_ACCOUNT',
  'FIREBASE_WEB_API_KEY',
  'CLOUDFLARE_ACCOUNT_ID',
  'CLOUDFLARE_PAGES_PROJECT',
  'PAGES_ORIGIN',
  'PHOTO_STORAGE_ACCESS_KEY_ID',
  'CLOUDFLARE_API_TOKEN_SET',
];
const SECRET_FLAG = 'CLOUDFLARE_API_TOKEN_SET';
const SECRET = 'CLOUDFLARE_API_TOKEN';
/** Kept as a secret so that the public logs hide it, although it is only the id of the key. */
const PHOTO_KEY = 'PHOTO_STORAGE_ACCESS_KEY_ID';
/** Optional: without them, the API and the web run with Sentry off (ADR-0006). */
const DSNS = ['SENTRY_API_DSN', 'SENTRY_WEB_DSN'];

/** Google's rule for project ids, which also ends each service account email. */
const PROJECT_ID = '[a-z][a-z0-9-]{4,28}[a-z0-9]';
const SHAPES = {
  GCP_PROJECT_ID: {
    pattern: new RegExp(`^${PROJECT_ID}$`),
    expected: 'a project id: 6 to 30 lowercase letters, digits or hyphens, as in cocotta-demo',
  },
  GCP_WORKLOAD_IDENTITY_PROVIDER: {
    pattern:
      /^projects\/\d+\/locations\/global\/workloadIdentityPools\/[a-z0-9-]+\/providers\/[a-z0-9-]+$/,
    expected:
      'the full name of the provider, with the project number, as in ' +
      'projects/123456789012/locations/global/workloadIdentityPools/github/providers/cocotta',
  },
  GCP_DEPLOY_SERVICE_ACCOUNT: {
    pattern: new RegExp(`^${PROJECT_ID}@${PROJECT_ID}\\.iam\\.gserviceaccount\\.com$`),
    expected: 'a service account email, as in cocotta-deploy@cocotta-demo.iam.gserviceaccount.com',
  },
  GCP_RUNTIME_SERVICE_ACCOUNT: {
    pattern: new RegExp(`^${PROJECT_ID}@${PROJECT_ID}\\.iam\\.gserviceaccount\\.com$`),
    expected: 'a service account email, as in cocotta-runtime@cocotta-demo.iam.gserviceaccount.com',
  },
  CLOUDFLARE_ACCOUNT_ID: {
    pattern: /^[0-9a-f]{32}$/,
    expected: 'the account id that the Cloudflare dashboard shows: 32 lowercase hexadecimal digits',
  },
  CLOUDFLARE_PAGES_PROJECT: {
    pattern: /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/,
    expected: 'the name of the Pages project: lowercase letters, digits and hyphens, as in cocotta',
  },
  PAGES_ORIGIN: {
    pattern: /^https:\/\/[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.pages\.dev$/,
    expected:
      'the production address of the project, with no path and no final slash, as in https://cocotta.pages.dev',
  },
};
/** A DSN of sentry.io: a public key, a host and a project number, and nothing that could split it. */
const DSN = /^https:\/\/[0-9a-f]+@[a-z0-9.-]+\/\d+$/;

/** What a web key is made of, as the build of the web checks it (`identity-config.ts`, ADR-0011). */
const WEB_API_KEY = /^[A-Za-z0-9_-]+$/;
/** What Compose and `pnpm dev:web` use as the web key: it has the shape of one, and is none. */
const EMULATOR_WEB_API_KEY = 'emulator-accepts-any-key';

/** The Access Key ID of R2 (ADR-0016). Its Secret Access Key has 64 digits. */
const PHOTO_ACCESS_KEY_ID = /^[0-9a-f]{32}$/;

const isSet = (value) => typeof value === 'string' && value.trim() !== '';
const secretIsSet = (env) => env[SECRET_FLAG] === 'true';

function missing(env) {
  return SETTINGS.filter((name) => (name === SECRET_FLAG ? !secretIsSet(env) : !isSet(env[name])));
}

/** The project that a service account email belongs to. */
const projectOf = (email) => email.split('@')[1].replace(/\.iam\.gserviceaccount\.com$/, '');

function invalid(env) {
  const problems = [];
  const present = (name) => isSet(env[name]);

  for (const [name, { pattern, expected }] of Object.entries(SHAPES)) {
    if (present(name) && !pattern.test(env[name])) {
      problems.push(`${name} must be ${expected}, and it is ${JSON.stringify(env[name])}`);
    }
  }
  const valid = (name) => present(name) && SHAPES[name].pattern.test(env[name]);

  for (const name of ['GCP_DEPLOY_SERVICE_ACCOUNT', 'GCP_RUNTIME_SERVICE_ACCOUNT']) {
    if (valid(name) && valid('GCP_PROJECT_ID') && projectOf(env[name]) !== env.GCP_PROJECT_ID) {
      problems.push(
        `${name} belongs to the project ${projectOf(env[name])}, not to GCP_PROJECT_ID (${env.GCP_PROJECT_ID})`,
      );
    }
  }
  if (
    valid('GCP_DEPLOY_SERVICE_ACCOUNT') &&
    env.GCP_DEPLOY_SERVICE_ACCOUNT === env.GCP_RUNTIME_SERVICE_ACCOUNT
  ) {
    problems.push(
      'GCP_DEPLOY_SERVICE_ACCOUNT and GCP_RUNTIME_SERVICE_ACCOUNT must be two different accounts',
    );
  }

  // Public, and still never repeated here (ADR-0011).
  if (present('FIREBASE_WEB_API_KEY')) {
    if (!WEB_API_KEY.test(env.FIREBASE_WEB_API_KEY)) {
      problems.push(
        'FIREBASE_WEB_API_KEY must be the web key of the project, as Identity Platform shows it: ' +
          'only letters, digits, hyphens and underscores',
      );
    } else if (env.FIREBASE_WEB_API_KEY === EMULATOR_WEB_API_KEY) {
      problems.push(
        'FIREBASE_WEB_API_KEY is the filler of the local emulator, not the web key of the project',
      );
    }
  }

  if (
    present('PHOTO_STORAGE_ACCESS_KEY_ID') &&
    !PHOTO_ACCESS_KEY_ID.test(env.PHOTO_STORAGE_ACCESS_KEY_ID)
  ) {
    problems.push(
      'PHOTO_STORAGE_ACCESS_KEY_ID must be the Access Key ID that R2 shows: 32 lowercase ' +
        'hexadecimal digits. If it is the Secret Access Key, which has 64, delete this variable and ' +
        'create another key (docs/despliegue.md)',
    );
  }

  // A DSN is not a secret, but logs keep whatever they are given, so it is never repeated here.
  for (const name of DSNS) {
    if (present(name) && !DSN.test(env[name])) {
      problems.push(
        `${name} must be the DSN that Sentry shows in Client Keys (DSN): https, a public key, ` +
          'the host and the project number, with no secret key',
      );
    }
  }
  if (DSNS.every(present) && env.SENTRY_API_DSN === env.SENTRY_WEB_DSN) {
    problems.push(
      'SENTRY_API_DSN and SENTRY_WEB_DSN must come from two Sentry projects, one for each (ADR-0006)',
    );
  }
  return problems;
}

/**
 * `unconfigured` when no required setting exists, `ready` when all of them exist with their shape,
 * and `incomplete`, with what is wrong, otherwise.
 */
export function checkDeployConfig(env) {
  const absent = missing(env);
  if (absent.length === SETTINGS.length) return { state: 'unconfigured', problems: [] };

  const problems = [
    ...absent.map((name) =>
      name === SECRET_FLAG
        ? `The secret ${SECRET} is not set`
        : `The ${name === PHOTO_KEY ? 'secret' : 'variable'} ${name} is not set`,
    ),
    ...invalid(env),
  ];
  return { state: problems.length === 0 ? 'ready' : 'incomplete', problems };
}

/** GitHub reads `%`, a carriage return and a new line as the end of an annotation's text. */
const escapeAnnotation = (text) =>
  text.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');

const SKIPPED =
  'The demo was not deployed: this repository has none of the deploy settings. ' +
  'docs/despliegue.md says how to create them.';

/** What the step prints, writes for the next job and adds to the summary, and how it ends. */
export function report({ state, problems }) {
  if (state === 'unconfigured') {
    return {
      output: 'ready=false\n',
      lines: [`::notice title=Deploy skipped::${escapeAnnotation(SKIPPED)}`],
      summary: `### Deploy skipped\n\n${SKIPPED}\n`,
      exitCode: 0,
    };
  }
  if (state === 'incomplete') {
    return {
      output: 'ready=false\n',
      lines: problems.map(
        (problem) => `::error title=Deploy setup incomplete::${escapeAnnotation(problem)}`,
      ),
      summary:
        '### Deploy setup incomplete\n\n' +
        'The setup of docs/despliegue.md was started and is not finished:\n\n' +
        problems.map((problem) => `- ${problem}\n`).join(''),
      exitCode: 1,
    };
  }
  return {
    output: 'ready=true\n',
    lines: ['Every deploy setting is there, with its shape.'],
    summary: undefined,
    exitCode: 0,
  };
}

function main() {
  const result = report(checkDeployConfig(process.env));
  for (const line of result.lines) console.log(line);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, result.output);
  if (process.env.GITHUB_STEP_SUMMARY && result.summary !== undefined) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, result.summary);
  }
  process.exitCode = result.exitCode;
}

if (import.meta.main) main();
