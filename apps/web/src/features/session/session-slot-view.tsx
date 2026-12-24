import type { SessionStatus } from '../../shared/session/session';
import { Link } from '../../shared/ui/atoms/link/link';
import { signInHref } from '../sign-in/return-path';
import styles from './session-slot-view.module.css';

interface SessionSlotViewProps {
  /** What the page knows of the session now. */
  status: SessionStatus;
  /** Where «Iniciar sesión» comes back to, or home. */
  returnTo?: string | undefined;
}

/**
 * The place of the session in the header (G2 § 15, c16): empty, at its size, while the page does not
 * know the session; «Iniciar sesión» without one; and nothing with one, whose way to Ajustes is the tab
 * «Perfil» of M4.
 */
export function SessionSlotView({ status, returnTo = '/' }: SessionSlotViewProps) {
  return (
    <div className={styles.slot}>
      {status === 'signed-out' && (
        <Link href={signInHref(returnTo)} labelId="sesion.iniciar.enlace" />
      )}
    </div>
  );
}
