import { FormattedMessage } from 'react-intl';

import { Button } from '../../shared/ui/atoms/button/button';
import { Status } from '../../shared/ui/molecules/status/status';
import { ScreenInPlace } from '../../shared/ui/screen/screen-focus';
import { FormPage, FormPageGroup } from '../../shared/ui/templates/form-page/form-page';
import styles from './session-expired-view.module.css';

export interface SessionExpiredViewProps {
  /** While it signs out: «Iniciar sesión otra vez» is inactive, and keeps the focus. */
  leaving: boolean;
  /** It could not sign out: `comun.error_servidor`, above the button. */
  failed: boolean;
  onSignInAgain: () => void;
}

/**
 * c15, «Tu sesión ha caducado» (G2 § 15): the title, the text and «Iniciar sesión otra vez», primary.
 * It takes the place of the content of the screen, under the same header, so its title takes the
 * focus as it appears (`ScreenInPlace`). The layout of a form page, as the other screens of the
 * account, with no form: it has nothing to send.
 */
export function SessionExpiredView({ leaving, failed, onSignInAgain }: SessionExpiredViewProps) {
  return (
    <ScreenInPlace>
      <FormPage titleId="sesion.caducada.titulo" leadId="sesion.caducada.texto">
        <FormPageGroup>
          <div className={styles.send}>
            {/* Always on the page, so that its live regions are there before the first message. */}
            <div className={failed ? styles.message : undefined}>
              <Status tone="error">
                {failed ? <FormattedMessage id="comun.error_servidor" /> : undefined}
              </Status>
            </div>
            <Button
              size="detail"
              labelId="sesion.caducada.boton"
              inactive={leaving}
              onClick={onSignInAgain}
            />
          </div>
        </FormPageGroup>
      </FormPage>
    </ScreenInPlace>
  );
}
