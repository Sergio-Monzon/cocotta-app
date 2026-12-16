import { FormattedMessage } from 'react-intl';

import type { MessageId } from '../../shared/i18n/message-ids';
import { Button } from '../../shared/ui/atoms/button/button';
import { Link } from '../../shared/ui/atoms/link/link';
import { Status, type StatusTone } from '../../shared/ui/molecules/status/status';
import { FormPage, FormPageGroup } from '../../shared/ui/templates/form-page/form-page';

/** Why c9 could not check its link: no connection, or a failure on our side. */
export type LinkFailureId = Extract<MessageId, 'comun.sin_conexion' | 'comun.error_servidor'>;

export type LinkStateViewProps =
  /**
   * While it checks the code of the link with Identity Platform. `verifying`, for a link to verify
   * the email, which names the screen «Verificar el correo».
   */
  | { state: 'checking'; verifying?: boolean }
  /**
   * The link no longer serves: its code was used, expired or never was one (AUTH-2: the same for
   * all). «Pedir otro enlace» goes to `againHref`: c8, for a link to reset the password, and c7, for
   * a link to verify the email.
   */
  | { state: 'unusable'; againHref: string }
  /** The code could not be checked, so whether it serves is unknown. `verifying`, as above. */
  | { state: 'unreachable'; errorId: LinkFailureId; verifying?: boolean }
  /**
   * A link to verify the email did: «Hecho:», and «Continuar», which calls `onContinue`, inactive
   * while `continuing`, as the screen decides where it leads.
   */
  | { state: 'verified'; onContinue: () => void; continuing?: boolean };

/**
 * The title of each state (G2 § 15): «Verificar el correo» for a link to verify the email, and «El
 * enlace del correo» for a link to reset the password, and for any link that no longer serves.
 */
function titleOf(props: LinkStateViewProps): MessageId {
  switch (props.state) {
    case 'unusable':
      return 'cuenta.enlace.titulo';
    case 'verified':
      return 'verificar.enlace.titulo';
    case 'checking':
    case 'unreachable':
      return props.verifying === true ? 'verificar.enlace.titulo' : 'cuenta.enlace.titulo';
  }
}

function messageOf(props: LinkStateViewProps): { id: MessageId; tone: StatusTone } {
  switch (props.state) {
    case 'checking':
      return { id: 'cuenta.enlace.comprobando', tone: 'info' };
    case 'unusable':
      return { id: 'cuenta.enlace.error', tone: 'error' };
    case 'unreachable':
      return { id: props.errorId, tone: 'error' };
    case 'verified':
      return { id: 'verificar.hecho', tone: 'success' };
  }
}

/**
 * c9 (G2 § 15) while it checks its link and when the link does not lead to a form: its title, and
 * one `Status`, the same one from checking to the answer, so that a screen reader announces the
 * answer (G2 § 0.5). The error state leads to another link. A link to verify the email ends with
 * «Continuar», the primary button of G2 under «Hecho:»: a button and not a link, because where it
 * leads is decided when it is pressed. The layout of a form page, as the other screens of the
 * account, with no form: it has nothing to send.
 */
export function LinkStateView(props: LinkStateViewProps) {
  const message = messageOf(props);
  return (
    <FormPage titleId={titleOf(props)}>
      <FormPageGroup>
        <Status tone={message.tone}>
          <FormattedMessage id={message.id} />
        </Status>
        {props.state === 'unusable' && <Link href={props.againHref} labelId="cuenta.enlace.otro" />}
        {props.state === 'verified' && (
          <Button
            size="detail"
            labelId="verificar.continuar"
            inactive={props.continuing}
            onClick={props.onContinue}
          />
        )}
      </FormPageGroup>
    </FormPage>
  );
}
