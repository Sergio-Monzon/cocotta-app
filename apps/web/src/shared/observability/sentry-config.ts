// The settings of Sentry in the web (ADR-0006), fixed when the web is built. `vite.config.ts` reads
// them first, so a wrong value stops the build instead of reaching people. They end up in the
// public JavaScript: a DSN only lets someone send events, so it is public by design.

export interface SentryEnv {
  readonly VITE_SENTRY_DSN?: string;
  readonly VITE_SENTRY_ENVIRONMENT?: string;
  readonly VITE_SENTRY_RELEASE?: string;
  readonly VITE_SENTRY_SAMPLE_RATE?: string;
}

export interface SentryConfig {
  dsn: string;
  environment: string;
  release: string;
  sampleRate: number;
}

function invalid(name: keyof SentryEnv, reason: string): Error {
  return new Error(`${name} ${reason} (ADR-0006).`);
}

function required(env: SentryEnv, name: keyof SentryEnv): string {
  const value = env[name]?.trim() ?? '';
  if (value === '') throw invalid(name, 'is required when VITE_SENTRY_DSN is set');
  return value;
}

function parseDsn(dsn: string): string {
  let url: URL;
  try {
    url = new URL(dsn);
  } catch {
    throw invalid('VITE_SENTRY_DSN', 'is not a URL. Copy it as Sentry shows it in Client Keys');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw invalid('VITE_SENTRY_DSN', 'must use https, or http for a local test');
  }
  if (url.username === '' || !/\/\d+$/.test(url.pathname)) {
    throw invalid('VITE_SENTRY_DSN', 'needs a public key and a project number');
  }
  // Old DSNs carried a secret key, and this one would be public.
  if (url.password !== '') throw invalid('VITE_SENTRY_DSN', 'must not include a secret key');
  return dsn;
}

function parseSampleRate(value: string): number {
  const rate = Number(value);
  if (!Number.isFinite(rate) || rate < 0 || rate > 1) {
    throw invalid('VITE_SENTRY_SAMPLE_RATE', 'must be a number from 0 to 1, as in 1 or 0.25');
  }
  return rate;
}

/**
 * Reads the settings, or returns `undefined` when there is no DSN, which leaves Sentry out and reads
 * nothing else. With a DSN, a missing or impossible value throws. None of them has a default.
 */
export function readSentryConfig(env: SentryEnv): SentryConfig | undefined {
  const dsn = env.VITE_SENTRY_DSN?.trim() ?? '';
  if (dsn === '') return undefined;

  return {
    dsn: parseDsn(dsn),
    environment: required(env, 'VITE_SENTRY_ENVIRONMENT'),
    release: required(env, 'VITE_SENTRY_RELEASE'),
    sampleRate: parseSampleRate(required(env, 'VITE_SENTRY_SAMPLE_RATE')),
  };
}
