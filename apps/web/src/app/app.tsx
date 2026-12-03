import { FormattedMessage } from 'react-intl';
import { Redirect, Route, Router, Link as RouteLink, Switch, type AroundNavHandler } from 'wouter';

import { AccessibilitySettingsContainer } from '../features/accessibility-settings/accessibility-settings-container';
import { ApiStatusContainer } from '../features/api-status/api-status-container';
import type { ApiClient } from '../shared/api/client';
import { AppIntlProvider } from '../shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../shared/observability/report-errors';
import { ScreenFocus, ScreenTitle } from '../shared/ui/screen/screen-focus';
import styles from './app.module.css';

interface AppProps {
  apiClient: ApiClient;
  /** Reports the errors that the page handles but that are bugs. Absent without Sentry. */
  reportError?: ReportHandledError | undefined;
}

/**
 * As the browser does with a link to the page that is open: it takes that page's place in the
 * history instead of adding it again, so that «Atrás» never lands on the same page.
 */
const replaceSamePage: AroundNavHandler = (navigate, to, options) => {
  const samePage = new URL(to, window.location.href).href === window.location.href;
  navigate(to, samePage ? { ...options, replace: true } : options);
};

/** The page and its screens, one for each route of ADR-0012. */
export function App({ apiClient, reportError }: AppProps) {
  return (
    <AppIntlProvider>
      <Router aroundNav={replaceSamePage}>
        <ScreenFocus>
          <div className={styles.page}>
            {/* «Cocotta», the way home (D-HEADERLINK), and «Accesibilidad» at the top right. */}
            <header className={styles.header}>
              <RouteLink href="/" className={styles.home}>
                <FormattedMessage id="app.name" />
              </RouteLink>
              <AccessibilitySettingsContainer />
            </header>
            <main className={styles.main}>
              <Switch>
                <Route path="/">
                  <ScreenTitle>
                    <FormattedMessage id="app.name" />
                  </ScreenTitle>
                  <ApiStatusContainer client={apiClient} reportError={reportError} />
                </Route>
                {/* G2 has no screen and no text for a page that does not exist, so an address that
                    the app does not know goes home, in its place in the history (ADR-0012). */}
                <Route>
                  <Redirect to="/" replace />
                </Route>
              </Switch>
            </main>
          </div>
        </ScreenFocus>
      </Router>
    </AppIntlProvider>
  );
}
