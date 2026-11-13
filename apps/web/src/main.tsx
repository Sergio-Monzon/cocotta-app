import '@cocotta/tokens/tokens.css';
import './shared/styles/fonts.css';
import './shared/styles/base.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './app/app';
import { createApiClient } from './shared/api/client';
import { startErrorReporting } from './shared/observability/report-errors';

const container = document.getElementById('root');
if (container === null) throw new Error('index.html has no element with the id "root".');

// Only a build with a DSN has Sentry in it (ADR-0006). Without one, the build writes an empty text
// here, knows that the condition is false, and leaves out the import and the chunk it would load.
const reportError = import.meta.env.VITE_SENTRY_DSN
  ? startErrorReporting(import.meta.env, () => import('./shared/observability/sentry'))
  : undefined;

createRoot(container, {
  onUncaughtError: reportError,
  onCaughtError: reportError,
  onRecoverableError: reportError,
}).render(
  <StrictMode>
    <App apiClient={createApiClient(import.meta.env.VITE_API_BASE_URL)} />
  </StrictMode>,
);
