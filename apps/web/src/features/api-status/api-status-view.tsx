import { FormattedMessage } from 'react-intl';

import type { HealthResponse } from '../../shared/api/client';
import styles from './api-status-view.module.css';

export type ApiStatus =
  | { state: 'loading' }
  | { state: 'available'; status: HealthResponse['status'] }
  | { state: 'unavailable' };

const PRESENTATION = {
  loading: {
    role: 'status',
    tone: styles.info,
    prefix: 'estado.prefijo.info',
    message: 'api.estado.cargando',
  },
  available: {
    role: 'status',
    tone: styles.success,
    prefix: 'estado.prefijo.hecho',
    message: 'api.estado.disponible',
  },
  unavailable: {
    // An alert reaches a screen reader at once, which is what G2 asks of an error.
    role: 'alert',
    tone: styles.error,
    prefix: 'estado.prefijo.error',
    message: 'api.estado.no_disponible',
  },
} as const;

/** Shows what it receives by props. It asks for nothing (ADR-0004). */
export function ApiStatusView({ apiStatus }: { apiStatus: ApiStatus }) {
  const { role, tone, prefix, message } = PRESENTATION[apiStatus.state];
  const values = apiStatus.state === 'available' ? { estado: apiStatus.status } : undefined;

  // The written prefix says the state as well as the color, so the state survives without color.
  // The catalog joins the two, because the space and the order between them belong to the language.
  return (
    <p role={role} className={[styles.status, tone].join(' ')}>
      <FormattedMessage
        id="estado.con_prefijo"
        values={{
          prefijo: <FormattedMessage id={prefix} />,
          mensaje: <FormattedMessage id={message} values={values} />,
          strong: (chunks) => <strong>{chunks}</strong>,
        }}
      />
    </p>
  );
}
