import type { ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { Icon } from '../../shared/ui/atoms/icon/icon';
import styles from './cook.module.css';

interface CookHeaderProps {
  /** The title of the screen, in the middle. Absent while there is no step. */
  children?: ReactNode;
  onLeave: () => void;
  /** «Aa» asks for the accessibility sheet, and gives itself, so that the focus comes back to it. */
  onAccessibility: (button: HTMLElement) => void;
}

/** The header of «Cocinar ahora», in the place of the one of the app (G2 § 9, «Anatomía»). */
export function CookHeader({ children, onLeave, onAccessibility }: CookHeaderProps) {
  const intl = useIntl();
  return (
    <div className={styles.header}>
      <button type="button" className={styles.leave} onClick={onLeave}>
        <Icon name="x" />
        <span>
          <FormattedMessage id="cocinar.salir" />
        </span>
      </button>
      {children}
      {/* The same name as in the header of the app, for the same thing (WCAG 3.2.4). */}
      <button
        type="button"
        className={styles.letters}
        aria-label={intl.formatMessage({ id: 'accesibilidad.abrir' })}
        onClick={({ currentTarget }) => {
          onAccessibility(currentTarget);
        }}
      >
        <FormattedMessage id="cocinar.letra" />
      </button>
    </div>
  );
}
