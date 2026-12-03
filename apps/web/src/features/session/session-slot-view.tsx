import type { SessionStatus } from '../../shared/session/session';
import { Link } from '../../shared/ui/atoms/link/link';
import styles from './session-slot-view.module.css';

interface SessionSlotViewProps {
  /** What the page knows of the session now. */
  status: SessionStatus;
}

/**
 * The place of the session in the header (G2 § 15, c16): empty, at its size, while the page does not
 * know the session; «Iniciar sesión» without one; and, with one, the place of «Perfil».
 */
export function SessionSlotView({ status }: SessionSlotViewProps) {
  return (
    <div className={styles.slot}>
      {status === 'signed-out' && <Link href="/sign-in" labelId="sesion.iniciar.enlace" />}
      {/* TODO(T10.6b): with a session, the header icon link «Perfil» to `/settings`, with the icon
          `user` and the name `nav.perfil` (G2 § 15, c16; D-SETTINGSMIN). Until then the place stays
          empty, at its size. */}
    </div>
  );
}
