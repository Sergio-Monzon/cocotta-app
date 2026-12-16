import { useEffect, useRef, type SubmitEvent } from 'react';
import { FormattedMessage } from 'react-intl';

import { Button } from '../../shared/ui/atoms/button/button';
import { Link } from '../../shared/ui/atoms/link/link';
import { Status } from '../../shared/ui/molecules/status/status';
import { TextField } from '../../shared/ui/molecules/text-field/text-field';
import { FormPage, FormPageGroup } from '../../shared/ui/templates/form-page/form-page';
import { SIGN_IN_PATH } from '../sign-in/return-path';
import type { ResetLinkErrorId, ResetLinkFieldErrorId } from './reset-password';
import styles from './reset-password-view.module.css';

export interface ResetPasswordViewProps {
  /** While it asks for the link: «Enviar el enlace» is inactive. G2 gives c8 no «Info:» for it. */
  sending: boolean;
  /** The link was asked for: the neutral «Info:» of AUTH-2, above the button. */
  sent: boolean;
  /** The error of the form, above «Enviar el enlace». */
  errorId?: ResetLinkErrorId | undefined;
  /**
   * The error of the field of the email. A new object for each answer that has it, so that each one
   * gives the field the focus (G2 § 15, «Accesibilidad»).
   */
  fieldError?: { readonly id: ResetLinkFieldErrorId } | undefined;
  /** What the field starts with: the email written on c1, if the person came from there. */
  email?: string | undefined;
  /** What the person wrote, each time the form is sent. */
  onSubmit: (email: string) => void;
}

/**
 * c8, «Restablecer la contraseña» (G2 § 15): the title, its lead, the email, and then «Enviar el
 * enlace» with the message of the form above it, and «Volver a iniciar sesión». The template of a
 * form page inside the screen's own form, which the browser does not check (D-FORMPAGE). The field
 * holds what was written, and the view only reads it when the form is sent.
 */
export function ResetPasswordView({
  sending,
  sent,
  errorId,
  fieldError,
  email,
  onSubmit,
}: ResetPasswordViewProps) {
  const form = useRef<HTMLFormElement>(null);
  const message = sending
    ? undefined
    : (errorId ?? (sent ? 'contrasena.restablecer.enviado' : undefined));

  // At each answer with the error of the field, the field takes the focus.
  useEffect(() => {
    if (fieldError === undefined) return;
    const field = form.current?.elements.namedItem('email');
    if (field instanceof HTMLInputElement) field.focus();
  }, [fieldError]);

  function send(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // A text field always gives text, never a file.
    onSubmit(new FormData(event.currentTarget).get('email') as string);
  }

  return (
    <form ref={form} noValidate onSubmit={send}>
      <FormPage titleId="contrasena.restablecer.titulo" leadId="contrasena.restablecer.texto">
        <FormPageGroup>
          <TextField
            kind="email"
            name="email"
            labelId="cuenta.campo.correo"
            defaultValue={email ?? ''}
            errorId={fieldError?.id}
          />
        </FormPageGroup>
        <FormPageGroup>
          <div className={styles.send}>
            {/* Always on the page, so that its live regions are there before the first message. */}
            <div className={message === undefined ? undefined : styles.message}>
              <Status tone={errorId === undefined ? 'info' : 'error'}>
                {message === undefined ? undefined : <FormattedMessage id={message} />}
              </Status>
            </div>
            <Button
              type="submit"
              size="detail"
              labelId="contrasena.restablecer.boton"
              inactive={sending}
            />
          </div>
          <Link href={SIGN_IN_PATH} labelId="contrasena.restablecer.volver" />
        </FormPageGroup>
      </FormPage>
    </form>
  );
}
