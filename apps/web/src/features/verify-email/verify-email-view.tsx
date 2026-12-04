import { useId } from 'react';
import { FormattedMessage } from 'react-intl';

import { Button } from '../../shared/ui/atoms/button/button';
import { Status, type StatusTone } from '../../shared/ui/molecules/status/status';
import { FormPage, FormPageGroup } from '../../shared/ui/templates/form-page/form-page';
import type { VerifyEmailMessageId } from './verify-email';
import styles from './verify-email-view.module.css';

/**
 * The state of each message of c7 (G2 § 15): what it is doing while a button runs and the email
 * sent, two warnings and two errors.
 */
const TONES = {
  'verificar.comprobando': 'info',
  'verificar.enviando': 'info',
  'verificar.reenviado': 'info',
  'verificar.pendiente': 'warning',
  'verificar.demasiados': 'warning',
  'comun.sin_conexion': 'error',
  'comun.error_servidor': 'error',
} as const satisfies Record<VerifyEmailMessageId, StatusTone>;

export interface VerifyEmailViewProps {
  /** The email of the person, as the SDK has it. Shown on screen, and nowhere else. */
  email: string;
  /** While it checks or sends: «Ya lo verifiqué» and «Reenviar el correo» are inactive. */
  busy: boolean;
  /**
   * The message of c7, above «Ya lo verifiqué»: while a button runs, what it is doing, as c1 says
   * «Info: iniciando sesión…» (c3); and then how it ended.
   */
  messageId?: VerifyEmailMessageId | undefined;
  /** While it signs out: «Cerrar sesión» is inactive. */
  leaving: boolean;
  onCheck: () => void;
  onResend: () => void;
  onSignOut: () => void;
}

/**
 * c7, «Revisa tu correo» (G2 § 15), the only screen of an account whose email is not verified
 * (D-PASSWORD): what to do, with the email of the person; «Ya lo verifiqué», primary, with the
 * message of the screen above it; the help and «Reenviar el correo», secondary; and «Cerrar sesión»,
 * neutral, its only other way out. The layout of a form page, with no form: nothing is written here.
 *
 * `{correo}` goes isolated between FSI and PDI, as G2 asks, so that an address in a script written
 * right to left does not reorder the sentence around it.
 */
export function VerifyEmailView({
  email,
  busy,
  messageId,
  leaving,
  onCheck,
  onResend,
  onSignOut,
}: VerifyEmailViewProps) {
  const helpId = useId();
  const correo = `⁨${email}⁩`;

  return (
    <FormPage titleId="verificar.titulo" leadId="verificar.texto" leadValues={{ correo }}>
      <FormPageGroup>
        <div className={styles.send}>
          {/* Always on the page, so that its live regions are there before the first message. */}
          <div className={messageId === undefined ? undefined : styles.message}>
            <Status tone={messageId === undefined ? 'info' : TONES[messageId]}>
              {messageId === undefined ? undefined : (
                <FormattedMessage id={messageId} values={{ correo }} />
              )}
            </Status>
          </div>
          <Button size="detail" labelId="verificar.ya" inactive={busy} onClick={onCheck} />
        </div>
        <p id={helpId} className={styles.help}>
          <FormattedMessage id="verificar.ayuda" />
        </p>
        <Button
          variant="secondary"
          labelId="verificar.reenviar"
          inactive={busy}
          onClick={onResend}
          aria-describedby={helpId}
        />
        <Button variant="neutral" labelId="sesion.cerrar" inactive={leaving} onClick={onSignOut} />
      </FormPageGroup>
    </FormPage>
  );
}
