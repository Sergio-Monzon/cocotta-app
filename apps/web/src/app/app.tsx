import { FormattedMessage } from 'react-intl';

import { ApiStatusContainer } from '../features/api-status/api-status-container';
import type { ApiClient } from '../shared/api/client';
import { AppIntlProvider } from '../shared/i18n/app-intl-provider';
import styles from './app.module.css';

export function App({ apiClient }: { apiClient: ApiClient }) {
  return (
    <AppIntlProvider>
      <main className={styles.page}>
        <h1 className={styles.title}>
          <FormattedMessage id="app.name" />
        </h1>
        <ApiStatusContainer client={apiClient} />
      </main>
    </AppIntlProvider>
  );
}
