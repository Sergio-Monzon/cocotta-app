import '@cocotta/tokens/tokens.css';
import './shared/styles/fonts.css';
import './shared/styles/base.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './app/app';
import { rootOptions } from './app/root-options';
import { createApiClient } from './shared/api/client';
import { CodedError } from './shared/errors/coded-error';
import { CODES } from './shared/errors/codes';
import { startErrorReporting } from './shared/observability/report-errors';

const container = document.getElementById('root');
if (container === null) throw new CodedError(CODES.ROOT_ELEMENT_MISSING);

// Only a build with a DSN has Sentry in it (ADR-0006). Without one, the build writes an empty text
// here, knows that the condition is false, and leaves out the import and the chunk it would load.
// That is why this condition stays here, next to the `import()`, and not in a tested function.
const reporter = import.meta.env.VITE_SENTRY_DSN
  ? startErrorReporting(import.meta.env, () => import('./shared/observability/sentry'))
  : undefined;

createRoot(container, rootOptions(reporter?.reactError)).render(
  <StrictMode>
    <App
      apiClient={createApiClient(import.meta.env.VITE_API_BASE_URL)}
      reportError={reporter?.handledError}
    />
  </StrictMode>,
);
