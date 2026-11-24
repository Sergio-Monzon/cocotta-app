import { FormattedMessage } from 'react-intl';

import { AccessibilitySettingsContainer } from '../features/accessibility-settings/accessibility-settings-container';
import { ApiStatusContainer } from '../features/api-status/api-status-container';
import type { ApiClient } from '../shared/api/client';
import { AppIntlProvider } from '../shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../shared/observability/report-errors';
import styles from './app.module.css';

interface AppProps {
  apiClient: ApiClient;
  /** Reports the errors that the page handles but that are bugs. Absent without Sentry. */
  reportError?: ReportHandledError | undefined;
}

export function App({ apiClient, reportError }: AppProps) {
  return (
    <AppIntlProvider>
      <main className={styles.page}>
        {/* The header of the page: its title and, at the top right, «Accesibilidad» (D-ACCENTRY). */}
        <header className={styles.header}>
          <h1 className={styles.title}>
            <FormattedMessage id="app.name" />
          </h1>
          <AccessibilitySettingsContainer />
        </header>
        <ApiStatusContainer client={apiClient} reportError={reportError} />
      </main>
    </AppIntlProvider>
  );
}
