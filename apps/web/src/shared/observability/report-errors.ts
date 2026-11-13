import { readSentryConfig, type SentryConfig, type SentryEnv } from './sentry-config';

/** What the root of React calls with each error it catches (`createRoot` options). */
export type ReportError = (
  error: unknown,
  errorInfo: { componentStack?: string | undefined },
) => void;

/** What the chunk of `sentry.ts` offers once it has loaded. */
export interface SentryModule {
  startSentry(config: SentryConfig): ReportError;
}

/** How many errors wait while the chunk downloads. More would only repeat the same failure. */
const MAX_WAITING = 20;

/**
 * Loads Sentry in a chunk of its own, and only with a DSN (ADR-0006). Without one it loads nothing
 * and returns `undefined`, so React keeps its own handling. With one, it starts loading at once, and
 * the errors that arrive meanwhile wait, in order, until Sentry is ready. If the chunk never
 * arrives, because there is no network, the app goes on and those errors stay in the console.
 */
export function startErrorReporting(
  env: SentryEnv,
  load: () => Promise<SentryModule>,
): ReportError | undefined {
  const config = readSentryConfig(env);
  if (config === undefined) return undefined;

  let report: ReportError | undefined;
  let waiting: Parameters<ReportError>[] | undefined = [];
  void load().then(
    (sentry) => {
      report = sentry.startSentry(config);
      for (const args of waiting ?? []) report(...args);
      waiting = undefined;
    },
    () => {
      waiting = undefined;
    },
  );

  return (error, errorInfo) => {
    // Once the root has a callback, React no longer logs the error, so it is logged here.
    console.error(error);
    if (report !== undefined) report(error, errorInfo);
    else if (waiting !== undefined && waiting.length < MAX_WAITING)
      waiting.push([error, errorInfo]);
  };
}
