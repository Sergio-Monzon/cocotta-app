import type { SubmitEvent } from 'react';
import { FormattedMessage } from 'react-intl';

import type { MessageId } from '../../shared/i18n/message-ids';
import { Button } from '../../shared/ui/atoms/button/button';
import { Link } from '../../shared/ui/atoms/link/link';
import { Status } from '../../shared/ui/molecules/status/status';
import { TextField } from '../../shared/ui/molecules/text-field/text-field';
import { FormPage, FormPageGroup } from '../../shared/ui/templates/form-page/form-page';
import { RESET_PASSWORD_PATH } from './return-path';
import type { Credentials, SignInErrorId } from './sign-in';
import styles from './sign-in-view.module.css';

/** What c1 says when the person arrives from another screen, as after signing out (G2 § 15). */
export type SignInArrivalId = Extract<MessageId, 'sesion.cerrada'>;

export interface SignInViewProps {
  /** While it signs in: «Iniciar sesión» is inactive, and «Info: iniciando sesión…» says so (c3). */
  sending: boolean;
  /** The error of the form, above «Iniciar sesión» (c2 and c3). */
  errorId?: SignInErrorId | undefined;
  /** An «Info:» of how the person arrived, in the same place, until they send the form. */
  arrivalId?: SignInArrivalId | undefined;
  /** What the person wrote, each time the form is sent. */
  onSubmit: (credentials: Credentials) => void;
}

/**
 * c1, «Iniciar sesión» (G2 § 15), with its states c2 and c3. The template of a form page inside the
 * screen's own form, which the browser does not check (D-FORMPAGE): the email and the password,
 * and then «Iniciar sesión» with the message of the form above it, «¿Olvidaste tu contraseña?» and
 * «¿Tienes una invitación? Crea tu cuenta». The fields hold what was written, so an error keeps it;
 * the view only reads it when the form is sent, and hands it on without keeping it.
 *
 * No error goes in a field: each one is about the form, never about which field was wrong (AUTH-2).
 */
export function SignInView({ sending, errorId, arrivalId, onSubmit }: SignInViewProps) {
  const message = sending ? 'sesion.iniciar.enviando' : (errorId ?? arrivalId);

  function send(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    // A text field always gives text, never a file.
    onSubmit({ email: form.get('email') as string, password: form.get('password') as string });
  }

  return (
    <form noValidate onSubmit={send}>
      <FormPage titleId="sesion.iniciar.titulo">
        <FormPageGroup>
          <TextField kind="email" name="email" labelId="cuenta.campo.correo" />
          <TextField kind="current-password" name="password" labelId="cuenta.campo.contrasena" />
        </FormPageGroup>
        <FormPageGroup>
          <div className={styles.send}>
            {/* Always on the page, so that its live regions are there before the first message. */}
            <div className={message === undefined ? undefined : styles.message}>
              <Status tone={sending || errorId === undefined ? 'info' : 'error'}>
                {message === undefined ? undefined : <FormattedMessage id={message} />}
              </Status>
            </div>
            <Button type="submit" size="detail" labelId="sesion.iniciar.boton" inactive={sending} />
          </div>
          {/* The sign-up arrives with T11, which fixes its address: until then the router takes it
              home (ADR-0012). */}
          <Link href={RESET_PASSWORD_PATH} labelId="sesion.iniciar.olvido" />
          <Link href="/sign-up" labelId="sesion.iniciar.alta" />
        </FormPageGroup>
      </FormPage>
    </form>
  );
}
