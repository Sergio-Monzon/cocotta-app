import { useId } from 'react';
import { FormattedMessage } from 'react-intl';

import { Button } from '../../shared/ui/atoms/button/button';
import { Status } from '../../shared/ui/molecules/status/status';
import { FormPage, FormPageGroup } from '../../shared/ui/templates/form-page/form-page';
import styles from './settings-view.module.css';

export interface SettingsViewProps {
  /** While it signs out: «Cerrar sesión» is inactive, and keeps the focus. */
  leaving: boolean;
  /** It could not sign out: `comun.error_servidor`, above «Cerrar sesión». */
  failed: boolean;
  onSignOut: () => void;
}

/**
 * c10, Perfil › Ajustes (G2 § 15), as T10 leaves it (D-SETTINGSMIN): the title «Ajustes» and only
 * the section «Cuenta», with «Cerrar sesión», neutral, and its help under it. «Volver» goes in the
 * header of the page (`app.tsx`). T12 adds the sections «Alias», «¿Cómo sueles cocinar?», «Zona
 * horaria» and «Accesibilidad» before this one, and T13 «Borrar la cuenta» at its end.
 */
export function SettingsView({ leaving, failed, onSignOut }: SettingsViewProps) {
  const helpId = useId();

  return (
    <FormPage titleId="ajustes.titulo">
      <FormPageGroup>
        <h2 className={styles.section}>
          <FormattedMessage id="ajustes.cuenta" />
        </h2>
        <div className={styles.send}>
          {/* Always on the page, so that its live regions are there before the first message. */}
          <div className={failed ? styles.message : undefined}>
            <Status tone="error">
              {failed ? <FormattedMessage id="comun.error_servidor" /> : undefined}
            </Status>
          </div>
          <Button
            variant="neutral"
            labelId="sesion.cerrar"
            inactive={leaving}
            onClick={onSignOut}
            aria-describedby={helpId}
          />
        </div>
        <p id={helpId} className={styles.help}>
          <FormattedMessage id="sesion.cerrar.ayuda" />
        </p>
      </FormPageGroup>
    </FormPage>
  );
}
