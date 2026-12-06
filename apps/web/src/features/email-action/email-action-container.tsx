import { ScreenInPlace } from '../../shared/ui/screen/screen-focus';
import { RESET_PASSWORD_PATH } from '../sign-in/return-path';
import type { EmailLink } from './email-link';
import { LinkStateView } from './link-state-view';

interface EmailActionContainerProps {
  /** The link that the page read on arrival, whose address no longer holds it (`EmailLinkRoute`). */
  link: EmailLink;
}

/** The screen of c9 for each link (G2 § 15). */
function screenFor(link: EmailLink) {
  switch (link.mode) {
    // The next commit of T10.8 answers `resetPassword` with the form of the new password, and T10.9
    // adds `verifyEmail` here. Until then, every link shows the error state.
    case 'resetPassword':
    case 'unusable':
      return <LinkStateView state="unusable" againHref={RESET_PASSWORD_PATH} />;
  }
}

/**
 * c9, «El enlace del correo» (G2 § 15), at `/auth/action`. Each of its states takes the place of the
 * last one without a change of address, so its title takes the focus as it appears, also on the
 * first load (`ScreenInPlace`): the person arrives from an email.
 */
export function EmailActionContainer({ link }: EmailActionContainerProps) {
  return <ScreenInPlace>{screenFor(link)}</ScreenInPlace>;
}
