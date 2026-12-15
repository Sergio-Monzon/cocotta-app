import { FormattedMessage, useIntl } from 'react-intl';

import { Button } from '../../shared/ui/atoms/button/button';
import { Status } from '../../shared/ui/molecules/status/status';
import { FormPage, FormPageGroup } from '../../shared/ui/templates/form-page/form-page';
import { ALIAS_SIGIL } from '../change-alias/alias-state';
import type { SaveFailureId } from '../onboarding/onboarding';
import styles from './delete-account-view.module.css';

export interface DeleteAccountViewProps {
  /** The alias of now, in its stored form, which one of the effects names. Without it, no effects. */
  alias?: string | undefined;
  /** Why the account could not be read, in place of the effects. */
  failureId?: SaveFailureId | undefined;
  /** «Volver» was pressed: back to Ajustes. */
  onBack: () => void;
  /** «Continuar» was pressed: on to c14. */
  onContinue: () => void;
}

/**
 * c13, the first step of deleting the account (G2 § 15; D-DELETE and AUTH-3), a serious surface: no
 * cocotte and no celebration. The title, which takes the focus, and its lead; the effects, a list,
 * one point for each `|` of `cuenta.borrar.efectos`; «Aviso: no se puede deshacer.», read after the
 * list and before the buttons; and «Volver», neutral, and «Continuar», serious, in the order of G2.
 * «Continuar» moves on to another screen, and G2 draws it as a button, as «Continuar» of c9.
 *
 * Until the account is read, or when it cannot be, the effects cannot name the alias: the title and
 * «Volver» stay, with the failure in place of the effects, so that there is always a way out and
 * nobody moves on without reading what will happen. G2 draws neither state.
 */
export function DeleteAccountView({
  alias,
  failureId,
  onBack,
  onContinue,
}: DeleteAccountViewProps) {
  const intl = useIntl();
  const effects =
    alias === undefined
      ? []
      : intl
          .formatMessage({ id: 'cuenta.borrar.efectos' }, { alias: ALIAS_SIGIL + alias })
          .split('|');

  return (
    <FormPage
      titleId="cuenta.borrar.titulo"
      leadId={alias === undefined ? undefined : 'cuenta.borrar.entradilla'}
    >
      {alias === undefined ? (
        <FormPageGroup>
          {/* Always on the page, so that its live regions are there before the failure. */}
          <Status tone="error">
            {failureId === undefined ? undefined : <FormattedMessage id={failureId} />}
          </Status>
        </FormPageGroup>
      ) : (
        <FormPageGroup>
          <ul className={styles.effects}>
            {effects.map((effect) => (
              <li key={effect}>{effect}</li>
            ))}
          </ul>
          <Status tone="warning">
            <FormattedMessage id="cuenta.borrar.aviso" />
          </Status>
        </FormPageGroup>
      )}
      <FormPageGroup>
        <Button variant="neutral" labelId="comun.volver" onClick={onBack} />
        {alias !== undefined && (
          <Button variant="serious" labelId="cuenta.borrar.continuar" onClick={onContinue} />
        )}
      </FormPageGroup>
    </FormPage>
  );
}
