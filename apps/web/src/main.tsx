// First of all: Zod must know not to try `eval` before any schema exists (ADR-0014).
import './app/zod-config';

import '@cocotta/tokens/tokens.css';
import './shared/styles/fonts.css';
import './shared/styles/base.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './app/app';
import { rootOptions } from './app/root-options';
import { SIGN_IN_PATH, VERIFY_EMAIL_PATH } from './features/sign-in/return-path';
import { createApiClient } from './shared/api/client';
import { CodedError } from './shared/errors/coded-error';
import { CODES } from './shared/errors/codes';
import { readIdentityConfig } from './shared/identity/identity-config';
import { createIdentityLoader } from './shared/identity/identity-loader';
import { startErrorReporting } from './shared/observability/report-errors';
import { pageLoaded } from './shared/page/page-loaded';
import { createSession } from './shared/session/session';

const container = document.getElementById('root');
if (container === null) throw new CodedError(CODES.ROOT_ELEMENT_MISSING);

// Only a build with a DSN has Sentry in it (ADR-0006). Without one, the build writes an empty text
// here, knows that the condition is false, and leaves out the import and the chunk it would load.
// That is why this condition stays here, next to the `import()`, and not in a tested function.
// The chunk waits for the page to load, and the errors meanwhile wait for it.
const reporter = import.meta.env.VITE_SENTRY_DSN
  ? startErrorReporting(import.meta.env, () =>
      pageLoaded().then(() => import('./shared/observability/sentry')),
    )
  : undefined;

// One session for the page (ADR-0011). Creating it loads nothing: the SDK arrives after the first
// paint, when `App` starts following it, and the API client asks it for the token of each request.
// The page of Google that the links of the emails open offers the way back to c7 or c1, wherever
// this page is served (D-EMAILPAGE).
const session = createSession(
  createIdentityLoader(readIdentityConfig(import.meta.env), {
    verifyUrl: new URL(VERIFY_EMAIL_PATH, window.location.origin).href,
    resetUrl: new URL(SIGN_IN_PATH, window.location.origin).href,
  }),
  reporter?.handledError,
);

createRoot(container, rootOptions(reporter?.reactError)).render(
  <StrictMode>
    <App
      apiClient={createApiClient(import.meta.env.VITE_API_BASE_URL, session)}
      session={session}
      reportError={reporter?.handledError}
    />
  </StrictMode>,
);
