// Linted by `lint:control` as if it were web code: Sentry only enters through `import()`, so that a
// build without a DSN has none of it (ADR-0006).
import { captureException } from '@sentry/react'; // lint-control: @typescript-eslint/no-restricted-imports
import { init } from '@sentry/browser'; // lint-control: @typescript-eslint/no-restricted-imports
import { startSentry } from '../../shared/observability/sentry'; // lint-control: @typescript-eslint/no-restricted-imports
import * as sentryModule from '../../shared/observability/sentry.js'; // lint-control: @typescript-eslint/no-restricted-imports
// Types leave nothing in the bundle, and the scrubber and the reporter are not the SDK.
import type { ErrorEvent } from '@sentry/react';
import type { SentryConfig } from '../../shared/observability/sentry-config';
import { startErrorReporting } from '../../shared/observability/report-errors';

export const lazily = () => import('../../shared/observability/sentry');
export const imported = [captureException, init, startSentry, sentryModule, startErrorReporting];
export type Imported = ErrorEvent | SentryConfig;
