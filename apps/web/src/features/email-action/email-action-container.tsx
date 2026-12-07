import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { ScreenInPlace } from '../../shared/ui/screen/screen-focus';
import { RESET_PASSWORD_PATH } from '../sign-in/return-path';
import type { EmailLink } from './email-link';
import { LinkStateView } from './link-state-view';
import { NewPasswordContainer } from './new-password-container';
import { VerifyLinkContainer } from './verify-link-container';

interface EmailActionContainerProps {
  /** The link that the page read on arrival, whose address no longer holds it (`EmailLinkRoute`). */
  link: EmailLink;
  /** The API client of the page, which «Continuar» of a verified email asks for the account. */
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/**
 * The screen of c9 for each link (G2 § 15). A link with no code, or with a mode that Cocotta does
 * not use, gives the error state, whose «Pedir otro enlace» goes to c8.
 */
function screenFor(
  link: EmailLink,
  client: ApiClient,
  reportError: ReportHandledError | undefined,
) {
  switch (link.mode) {
    case 'resetPassword':
      return <NewPasswordContainer code={link.code} reportError={reportError} />;
    case 'verifyEmail':
      return <VerifyLinkContainer code={link.code} client={client} reportError={reportError} />;
    case 'unusable':
      return <LinkStateView state="unusable" againHref={RESET_PASSWORD_PATH} />;
  }
}

/**
 * c9, «El enlace del correo» (G2 § 15), at `/auth/action`. Each of its states takes the place of the
 * last one without a change of address, so its title takes the focus as it appears, also on the
 * first load (`ScreenInPlace`): the person arrives from an email.
 */
export function EmailActionContainer({ link, client, reportError }: EmailActionContainerProps) {
  return <ScreenInPlace>{screenFor(link, client, reportError)}</ScreenInPlace>;
}
