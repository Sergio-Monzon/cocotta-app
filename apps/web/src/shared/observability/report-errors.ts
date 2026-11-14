import type { CodedError } from '../errors/coded-error';
import { readSentryConfig, type SentryConfig, type SentryEnv } from './sentry-config';

/** What the root of React calls with each error it catches (`createRoot` options). */
export type ReportError = (
  error: unknown,
  errorInfo: { componentStack?: string | undefined },
) => void;

/** Reports an error that the page caught and showed, but that is still a bug to fix. */
export type ReportHandledError = (error: CodedError) => void;

/** Where the page hands its errors to Sentry. */
export interface ErrorReporter {
  /** For the three error callbacks of the React root. */
  reactError: ReportError;
  /** For an error that the page handled, such as an answer of the API outside its contract. */
  handledError: ReportHandledError;
}

/** What the chunk of `sentry.ts` offers once it has loaded. */
export interface SentryModule {
  startSentry(config: SentryConfig): ErrorReporter;
}

/** How many errors wait while the chunk downloads. More would only repeat the same failure. */
const MAX_WAITING = 20;

/**
 * Loads Sentry in a chunk of its own, and only with a DSN (ADR-0006). Without one it loads nothing
 * and returns `undefined`, so React keeps its own handling. With one, it starts loading at once, and
 * the errors that arrive meanwhile wait, in order, until Sentry is ready. If the chunk never
 * arrives, because there is no network, the app goes on and those errors stay in the console.
 *
 * If Sentry fails to start, or to take an error, reporting stops for the rest of the visit: the
 * failure goes to the console, nothing more is sent, and no promise is left rejected.
 */
export function startErrorReporting(
  env: SentryEnv,
  load: () => Promise<SentryModule>,
): ErrorReporter | undefined {
  const config = readSentryConfig(env);
  if (config === undefined) return undefined;

  /** Set once Sentry is ready, and cleared for good if it fails. */
  let sentry: ErrorReporter | undefined;
  /** What waits for Sentry, or `undefined` once nothing should wait any more. */
  let waiting: ((ready: ErrorReporter) => void)[] | undefined = [];

  function stop(failure: unknown): void {
    sentry = undefined;
    waiting = undefined;
    console.error(failure);
  }

  function send(report: (ready: ErrorReporter) => void): void {
    if (sentry === undefined) {
      if (waiting !== undefined && waiting.length < MAX_WAITING) waiting.push(report);
      return;
    }
    try {
      report(sentry);
    } catch (failure) {
      stop(failure);
    }
  }

  void load().then(
    (module) => {
      try {
        sentry = module.startSentry(config);
      } catch (failure) {
        stop(failure);
        return;
      }
      const queued = waiting ?? [];
      waiting = undefined;
      for (const report of queued) send(report);
    },
    () => {
      waiting = undefined;
    },
  );

  return {
    reactError: (error, errorInfo) => {
      // Once the root has a callback, React no longer logs the error, so it is logged here.
      console.error(error);
      send((ready) => {
        ready.reactError(error, errorInfo);
      });
    },
    // The page already showed the failure, so there is nothing to log.
    handledError: (error) => {
      send((ready) => {
        ready.handledError(error);
      });
    },
  };
}
