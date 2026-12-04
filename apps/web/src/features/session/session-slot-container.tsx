import { useSession } from '../../shared/session/session-provider';
import { SessionSlotView } from './session-slot-view';

/** Reads the session, and leaves everything on screen to the view (ADR-0004). */
export function SessionSlotContainer() {
  const { status } = useSession();
  return <SessionSlotView status={status} />;
}
