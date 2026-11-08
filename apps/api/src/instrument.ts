// Starts Sentry when `SENTRY_DSN` is set, and does nothing otherwise (ADR-0006). `main.ts` imports
// this file first, so that the SDK is ready before the rest of the application loads.
import { startSentry } from './shared/observability/start-sentry.js';

startSentry(process.env);
