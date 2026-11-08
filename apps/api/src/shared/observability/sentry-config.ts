// The settings of Sentry in the API (ADR-0006). They come from the environment, and none of them has
// a default: a value that passed for production would be worse than refusing to start.

export interface SentryConfig {
  dsn: string;
  environment: string;
  release: string;
  sampleRate: number;
}

type Environment = Readonly<Record<string, string | undefined>>;

function invalid(name: string, reason: string): Error {
  return new Error(`${name} ${reason} (ADR-0006).`);
}

function required(env: Environment, name: string): string {
  const value = env[name]?.trim() ?? '';
  if (value === '') throw invalid(name, 'is required when SENTRY_DSN is set');
  return value;
}

/** Never repeats the DSN in an error, because logs keep whatever they are given. */
function parseDsn(dsn: string): string {
  let url: URL;
  try {
    url = new URL(dsn);
  } catch {
    throw invalid('SENTRY_DSN', 'is not a URL. Copy it as Sentry shows it in Client Keys (DSN)');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw invalid('SENTRY_DSN', 'must use https, or http for a local test');
  }
  if (url.username === '' || !/\/\d+$/.test(url.pathname)) {
    throw invalid('SENTRY_DSN', 'needs a public key and a project number');
  }
  // Old DSNs carried a secret key. The SDK does not need it, and it must never travel with events.
  if (url.password !== '') throw invalid('SENTRY_DSN', 'must not include a secret key');
  return dsn;
}

function parseSampleRate(value: string): number {
  const rate = Number(value);
  if (!Number.isFinite(rate) || rate < 0 || rate > 1) {
    throw invalid('SENTRY_SAMPLE_RATE', 'must be a number from 0 to 1, as in 1 or 0.25');
  }
  return rate;
}

/**
 * Reads the settings, or returns `undefined` when there is no DSN, which leaves Sentry off and reads
 * nothing else. With a DSN, a missing or impossible value throws, so that the API does not start.
 */
export function readSentryConfig(env: Environment): SentryConfig | undefined {
  const dsn = env.SENTRY_DSN?.trim() ?? '';
  if (dsn === '') return undefined;

  // The SDK reads this variable on its own and would start tracing, which ADR-0006 leaves out.
  if ((env.SENTRY_TRACES_SAMPLE_RATE?.trim() ?? '') !== '') {
    throw invalid('SENTRY_TRACES_SAMPLE_RATE', 'must not be set: tracing is off');
  }

  return {
    dsn: parseDsn(dsn),
    environment: required(env, 'SENTRY_ENVIRONMENT'),
    release: required(env, 'SENTRY_RELEASE'),
    sampleRate: parseSampleRate(required(env, 'SENTRY_SAMPLE_RATE')),
  };
}
