import type { SessionStatus } from '../../shared/session/session';
import { IconLink } from '../../shared/ui/atoms/icon-link/icon-link';
import { Link } from '../../shared/ui/atoms/link/link';
import { SETTINGS_PATH, signInHref } from '../sign-in/return-path';
import styles from './session-slot-view.module.css';

interface SessionSlotViewProps {
  /** What the page knows of the session now. */
  status: SessionStatus;
  /** Where «Iniciar sesión» comes back to, or home. */
  returnTo?: string | undefined;
}

/**
 * The place of the session in the header (G2 § 15, c16): empty, at its size, while the page does not
 * know the session; «Iniciar sesión» without one; and, with one, «Perfil», the link variant of the
 * header icon button, with the icon `user` and the name `nav.perfil`, which opens Ajustes (c10,
 * D-SETTINGSMIN).
 */
export function SessionSlotView({ status, returnTo = '/' }: SessionSlotViewProps) {
  return (
    <div className={styles.slot}>
      {status === 'signed-out' && (
        <Link href={signInHref(returnTo)} labelId="sesion.iniciar.enlace" />
      )}
      {status === 'signed-in' && <IconLink href={SETTINGS_PATH} name="user" labelId="nav.perfil" />}
    </div>
  );
}
