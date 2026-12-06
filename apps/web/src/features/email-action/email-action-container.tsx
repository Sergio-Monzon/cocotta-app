import type { ReportHandledError } from '../../shared/observability/report-errors';
import { ScreenInPlace } from '../../shared/ui/screen/screen-focus';
import { RESET_PASSWORD_PATH } from '../sign-in/return-path';
import type { EmailLink } from './email-link';
import { LinkStateView } from './link-state-view';
import { NewPasswordContainer } from './new-password-container';

interface EmailActionContainerProps {
  /** The link that the page read on arrival, whose address no longer holds it (`EmailLinkRoute`). */
  link: EmailLink;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/** The screen of c9 for each link (G2 § 15). */
function screenFor(link: EmailLink, reportError: ReportHandledError | undefined) {
  switch (link.mode) {
    case 'resetPassword':
      return <NewPasswordContainer code={link.code} reportError={reportError} />;
    // T10.9: `verifyEmail` joins here, with its own screen, and its error state leads to c7.
    case 'unusable':
      return <LinkStateView state="unusable" againHref={RESET_PASSWORD_PATH} />;
  }
}

/**
 * c9, «El enlace del correo» (G2 § 15), at `/auth/action`. Each of its states takes the place of the
 * last one without a change of address, so its title takes the focus as it appears, also on the
 * first load (`ScreenInPlace`): the person arrives from an email.
 */
export function EmailActionContainer({ link, reportError }: EmailActionContainerProps) {
  return <ScreenInPlace>{screenFor(link, reportError)}</ScreenInPlace>;
}
