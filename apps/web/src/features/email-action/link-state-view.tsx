import { FormattedMessage } from 'react-intl';

import type { MessageId } from '../../shared/i18n/message-ids';
import { Link } from '../../shared/ui/atoms/link/link';
import { Status } from '../../shared/ui/molecules/status/status';
import { FormPage, FormPageGroup } from '../../shared/ui/templates/form-page/form-page';

/** Why c9 could not check its link: no connection, or a failure on our side. */
export type LinkFailureId = Extract<MessageId, 'comun.sin_conexion' | 'comun.error_servidor'>;

export type LinkStateViewProps =
  /** While it checks the code of the link with Identity Platform. */
  | { state: 'checking' }
  /**
   * The link no longer serves: its code was used, expired or never was one (AUTH-2: the same for
   * all). «Pedir otro enlace» goes to `againHref`: c8, for a link to reset the password.
   */
  | { state: 'unusable'; againHref: string }
  /** The code could not be checked, so whether it serves is unknown. */
  | { state: 'unreachable'; errorId: LinkFailureId };

function messageOf(props: LinkStateViewProps): MessageId {
  switch (props.state) {
    case 'checking':
      return 'cuenta.enlace.comprobando';
    case 'unusable':
      return 'cuenta.enlace.error';
    case 'unreachable':
      return props.errorId;
  }
}

/**
 * c9, «El enlace del correo» (G2 § 15), while it checks its link and when the link does not lead to
 * a form: its title, and one `Status`, the same one from checking to the answer, so that a screen
 * reader announces the answer (G2 § 0.5). The error state leads to another link. The layout of a
 * form page, as the other screens of the account, with no form: it has nothing to send.
 */
export function LinkStateView(props: LinkStateViewProps) {
  return (
    <FormPage titleId="cuenta.enlace.titulo">
      <FormPageGroup>
        <Status tone={props.state === 'checking' ? 'info' : 'error'}>
          <FormattedMessage id={messageOf(props)} />
        </Status>
        {props.state === 'unusable' && <Link href={props.againHref} labelId="cuenta.enlace.otro" />}
      </FormPageGroup>
    </FormPage>
  );
}
