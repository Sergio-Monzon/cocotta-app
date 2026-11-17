import { FormattedMessage } from 'react-intl';

import type { HealthResponse } from '../../shared/api/client';
import type { MessageId } from '../../shared/i18n/message-ids';
import { Status, type StatusTone } from '../../shared/ui/molecules/status/status';

export type ApiStatus =
  | { state: 'loading' }
  | { state: 'available'; status: HealthResponse['status'] }
  | { state: 'unavailable' };

/** Each state of the API as a state of G1. A failure is an error, which G2 asks to announce at once. */
const PRESENTATION = {
  loading: { tone: 'info', message: 'api.estado.cargando' },
  available: { tone: 'success', message: 'api.estado.disponible' },
  unavailable: { tone: 'error', message: 'api.estado.no_disponible' },
} as const satisfies Record<ApiStatus['state'], { tone: StatusTone; message: MessageId }>;

/** Shows what it receives by props. It asks for nothing (ADR-0004). */
export function ApiStatusView({ apiStatus }: { apiStatus: ApiStatus }) {
  const { tone, message } = PRESENTATION[apiStatus.state];
  const values = apiStatus.state === 'available' ? { estado: apiStatus.status } : undefined;

  // `Status` writes the prefix and draws the icon of the state, so the state survives without color.
  return (
    <Status tone={tone}>
      <FormattedMessage id={message} values={values} />
    </Status>
  );
}
