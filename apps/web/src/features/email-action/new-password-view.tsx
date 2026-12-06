import { PASSWORD_MAX_LENGTH } from '@cocotta/domain';
import { useEffect, useRef, type SubmitEvent } from 'react';
import { FormattedMessage } from 'react-intl';

import { Button } from '../../shared/ui/atoms/button/button';
import { Link } from '../../shared/ui/atoms/link/link';
import { Status } from '../../shared/ui/molecules/status/status';
import { TextField } from '../../shared/ui/molecules/text-field/text-field';
import { FormPage, FormPageGroup } from '../../shared/ui/templates/form-page/form-page';
import { SIGN_IN_PATH } from '../sign-in/return-path';
import type { LinkFailureId } from './link-state-view';
import type { NewPasswordFieldErrorId } from './new-password';
import styles from './new-password-view.module.css';

export interface NewPasswordViewProps {
  /** While it saves: «Guardar la contraseña» is inactive. G2 gives c9 no «Info:» for it. */
  sending: boolean;
  /** The error of the form, above «Guardar la contraseña». */
  errorId?: LinkFailureId | undefined;
  /**
   * The error of the field of the new password. A new object for each answer that has it, so that
   * each one gives the field the focus (G2 § 15, «Accesibilidad»).
   */
  fieldError?: { readonly id: NewPasswordFieldErrorId } | undefined;
  /** What the person wrote, each time the form is sent. The view keeps none of it. */
  onSubmit: (password: string) => void;
}

/**
 * c9, «Elige una contraseña nueva» (G2 § 15), from a link to reset the password: the new password,
 * with its help, its eye and its error, and «Guardar la contraseña» with the message of the form
 * above it. The template of a form page inside the screen's own form, which the browser does not
 * check (D-FORMPAGE). The field holds what was written, and the view only reads it when the form is
 * sent, to hand it on: it is never in the state of the page. The field stops at the maximum of the
 * policy (D-FIELDLIMIT), which it counts in UTF-16 units, so never past it in code points.
 */
export function NewPasswordView({ sending, errorId, fieldError, onSubmit }: NewPasswordViewProps) {
  const form = useRef<HTMLFormElement>(null);
  const message = sending ? undefined : errorId;

  // At each answer with the error of the field, the field takes the focus.
  useEffect(() => {
    if (fieldError === undefined) return;
    const field = form.current?.elements.namedItem('password');
    if (field instanceof HTMLInputElement) field.focus();
  }, [fieldError]);

  function send(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // A text field always gives text, never a file.
    onSubmit(new FormData(event.currentTarget).get('password') as string);
  }

  return (
    <form ref={form} noValidate onSubmit={send}>
      <FormPage titleId="contrasena.nueva.titulo">
        <FormPageGroup>
          <TextField
            kind="new-password"
            name="password"
            labelId="cuenta.campo.contrasena_nueva"
            helpId="cuenta.campo.contrasena.ayuda"
            maxLength={PASSWORD_MAX_LENGTH}
            errorId={fieldError?.id}
          />
        </FormPageGroup>
        <FormPageGroup>
          <div className={styles.send}>
            {/* Always on the page, so that its live regions are there before the first message. */}
            <div className={message === undefined ? undefined : styles.message}>
              <Status tone="error">
                {message === undefined ? undefined : <FormattedMessage id={message} />}
              </Status>
            </div>
            <Button
              type="submit"
              size="detail"
              labelId="contrasena.nueva.boton"
              inactive={sending}
            />
          </div>
        </FormPageGroup>
      </FormPage>
    </form>
  );
}

/**
 * c9 once the new password is saved (G2 § 15): «Hecho:» under the same title, and «Iniciar sesión»
 * to c1, where the person signs in with it («El recorrido»: c9 → c1).
 */
export function PasswordSavedView() {
  return (
    <FormPage titleId="contrasena.nueva.titulo">
      <FormPageGroup>
        <Status tone="success">
          <FormattedMessage id="contrasena.nueva.hecho" />
        </Status>
        <Link href={SIGN_IN_PATH} labelId="sesion.iniciar.enlace" />
      </FormPageGroup>
    </FormPage>
  );
}
