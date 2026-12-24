import { FormattedMessage } from 'react-intl';

import { ButtonLink } from '../../shared/ui/atoms/button-link/button-link';
import { ScreenTitle } from '../../shared/ui/screen/screen-focus';
import { signInHref } from '../sign-in/return-path';
import styles from './signed-out-tab-view.module.css';

/**
 * s1 of M4: «Recetario» or «Perfil» without a session. It says what signing in is for, and does not send
 * away whoever has just pressed the tab. Signing in comes back to it, at `path`.
 */
export function SignedOutTabView({ path }: { path: string }) {
  return (
    <div className={styles.screen}>
      <ScreenTitle>
        <FormattedMessage id="sesion.pestana.titulo" />
      </ScreenTitle>
      <p className={styles.lead}>
        <FormattedMessage id="sesion.pestana.texto" />
      </p>
      <ButtonLink href={signInHref(path)} labelId="sesion.iniciar.boton" size="detail" />
    </div>
  );
}
