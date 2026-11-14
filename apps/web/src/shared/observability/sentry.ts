import { captureException, init, reactErrorHandler, type BrowserOptions } from '@sentry/react';

import type { ErrorReporter } from './report-errors';
import { scrubBreadcrumb, scrubEvent } from './scrub-event';
import type { SentryConfig } from './sentry-config';

// The only file of the web that loads Sentry, and it is its own chunk: `main.tsx` imports it with
// `import()`, and only in a build with a DSN. ESLint keeps every other import of Sentry out of the
// bundle (ADR-0006).

/**
 * Collect nothing about the visitor or the page. SDK 11 replaced `sendDefaultPii` with these
 * options, and by default collects all of them. `scrubEvent` would drop them anyway.
 */
const COLLECT_NOTHING: NonNullable<BrowserOptions['dataCollection']> = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
};

/** Starts the SDK, and returns where the page hands it its errors. */
export function startSentry(config: SentryConfig): ErrorReporter {
  init({
    dsn: config.dsn,
    environment: config.environment,
    release: config.release,
    sampleRate: config.sampleRate,
    dataCollection: COLLECT_NOTHING,
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
    // No tracing (ADR-0006): no traces sample rate, so no span is recorded, and no targets, so no
    // Sentry header goes to the API either, which CORS would refuse.
    tracePropagationTargets: [],
    // Counts of discarded events, sent on their own. Nothing here needs them.
    sendClientReports: false,
    // A session for each visit goes out without any error, and outside `beforeSend`.
    integrations: (defaults) => defaults.filter(({ name }) => name !== 'BrowserSession'),
  });
  return {
    // Adds the component stack of React as the cause of each error.
    reactError: reactErrorHandler(),
    // Marked as handled, which it was: the page showed its failure state.
    handledError: (error) => {
      captureException(error);
    },
  };
}
