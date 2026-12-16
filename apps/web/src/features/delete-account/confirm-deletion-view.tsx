import { useEffect, useRef, type SubmitEvent } from 'react';
import { FormattedMessage } from 'react-intl';

import { Button } from '../../shared/ui/atoms/button/button';
import { Status } from '../../shared/ui/molecules/status/status';
import { TextField } from '../../shared/ui/molecules/text-field/text-field';
import { FormPage, FormPageGroup } from '../../shared/ui/templates/form-page/form-page';
import type { DeleteAccountFailure } from './delete-account';
import styles from './confirm-deletion-view.module.css';

export interface ConfirmDeletionViewProps {
  /** While it deletes: «Borrar la cuenta» is inactive, and «Info: borrando la cuenta…» says so. */
  deleting: boolean;
  /**
   * Why the last try did not delete the account: the wrong password under its field, and the rest
   * above «Borrar la cuenta». A new object for each answer, so that each wrong password gives the
   * field the focus (G2 § 15, «Accesibilidad»).
   */
  failure?: DeleteAccountFailure | undefined;
  /** What the person wrote in the field, each time the form is sent. The view keeps nothing. */
  onSubmit: (password: string) => void;
  /** «Cancelar» was pressed: back to Ajustes, with nothing sent. */
  onCancel: () => void;
}

/**
 * c14, the second step of deleting the account (G2 § 15; D-DELETE and D-DELETESCREENS), a serious
 * surface: no cocotte and no celebration. The title «Confirma que eres tú», which takes the focus,
 * and its lead; the password, as c1 asks for it, so that a password manager fills it in; and
 * «Cancelar», neutral, and «Borrar la cuenta», serious, in the order of G2. The template of a form
 * page inside the screen's own form, which the browser does not check (D-FORMPAGE).
 *
 * The wrong password goes under its field. The other errors, and «Info: borrando la cuenta…» while it
 * deletes, go above «Borrar la cuenta», as the messages of every form (G2 § 15, «Anatomía»). The
 * field holds what was written, and the view only reads it when the form is sent.
 */
export function ConfirmDeletionView({
  deleting,
  failure,
  onSubmit,
  onCancel,
}: ConfirmDeletionViewProps) {
  const form = useRef<HTMLFormElement>(null);
  const fieldErrorId = failure?.kind === 'field-error' ? failure.errorId : undefined;
  const errorId = failure?.kind === 'error' ? failure.errorId : undefined;
  const message = deleting ? 'cuenta.borrar.enviando' : errorId;

  // At each answer with the error of the field, the field takes the focus.
  useEffect(() => {
    if (failure?.kind !== 'field-error') return;
    const field = form.current?.elements.namedItem('password');
    if (field instanceof HTMLInputElement) field.focus();
  }, [failure]);

  function send(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // A text field always gives text, never a file.
    onSubmit(new FormData(event.currentTarget).get('password') as string);
  }

  return (
    <form ref={form} noValidate onSubmit={send}>
      <FormPage titleId="cuenta.borrar.confirmar.titulo" leadId="cuenta.borrar.confirmar.texto">
        <FormPageGroup>
          <TextField
            kind="current-password"
            name="password"
            labelId="cuenta.campo.contrasena"
            errorId={fieldErrorId}
          />
        </FormPageGroup>
        <FormPageGroup>
          {/* Inactive while it deletes: leaving then would not stop the deletion, and the person
              would believe it cancelled. */}
          <Button
            variant="neutral"
            labelId="comun.cancelar"
            inactive={deleting}
            onClick={onCancel}
          />
          <div className={styles.send}>
            {/* Always on the page, so that its live regions are there before the first message. */}
            <div className={message === undefined ? undefined : styles.message}>
              <Status tone={deleting ? 'info' : 'error'}>
                {message === undefined ? undefined : <FormattedMessage id={message} />}
              </Status>
            </div>
            <Button
              type="submit"
              variant="serious"
              labelId="cuenta.borrar.boton"
              inactive={deleting}
            />
          </div>
        </FormPageGroup>
      </FormPage>
    </form>
  );
}
