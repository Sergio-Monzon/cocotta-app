import { httpIntegration, init, type NodeOptions } from '@sentry/nestjs';

import { scrubBreadcrumb, scrubEvent } from './scrub-event.js';
import { readSentryConfig } from './sentry-config.js';

/**
 * Collect nothing about a person or a request. SDK 11 replaced `sendDefaultPii` with these options,
 * and by default collects all of them (ADR-0006). `scrubEvent` would drop them anyway: this is the
 * first of two walls, so that they are not even gathered.
 */
const COLLECT_NOTHING: NonNullable<NodeOptions['dataCollection']> = {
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

/** Sessions are sent without any error, and outside `beforeSend`, so the allowlist never sees them. */
const SENDS_SESSIONS = new Set(['ProcessSession', 'Http']);

/**
 * Starts Sentry if the environment has a DSN, and says whether it did. Without one it does nothing
 * at all: the SDK is never initialised, so no error is captured and nothing is sent.
 */
export function startSentry(env: Readonly<Record<string, string | undefined>>): boolean {
  const config = readSentryConfig(env);
  if (config === undefined) return false;

  init({
    dsn: config.dsn,
    environment: config.environment,
    release: config.release,
    sampleRate: config.sampleRate,
    dataCollection: COLLECT_NOTHING,
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
    // No tracing (ADR-0006): no traces sample rate, so no span is recorded, and no Sentry headers on
    // outgoing requests. `readSentryConfig` refuses the variable that would turn it on.
    tracePropagationTargets: [],
    // Counts of discarded events, sent on their own. Nothing here needs them.
    sendClientReports: false,
    integrations: (defaults) => [
      ...defaults.filter(({ name }) => !SENDS_SESSIONS.has(name)),
      httpIntegration({ sessions: false }),
    ],
  });
  return true;
}
