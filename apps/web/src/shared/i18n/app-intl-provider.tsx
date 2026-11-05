import type { ReactNode } from 'react';
import { IntlProvider } from 'react-intl';

import messages from './es-ES.json';

export function AppIntlProvider({ children }: { children: ReactNode }) {
  return (
    <IntlProvider locale="es-ES" defaultLocale="es-ES" messages={messages}>
      {children}
    </IntlProvider>
  );
}
