import type { MouseEvent, SubmitEvent } from 'react';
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

/**
 * What c1 says when the person arrives from another screen, as after signing out or deleting the
 * account (G2 § 15).
 */
export type SignInArrivalId = Extract<MessageId, 'sesion.cerrada' | 'cuenta.borrada'>;

const CHECK_LEADS = {
  recipe: 'sesion.iniciar.receta',
  collection: 'sesion.iniciar.coleccion',
} as const satisfies Record<string, MessageId>;

export interface SignInViewProps {
  /** While it signs in: «Iniciar sesión» is inactive, and «Info: iniciando sesión…» says so (c3). */
  sending: boolean;
  /** The error of the form, above «Iniciar sesión» (c2 and c3). */
  errorId?: SignInErrorId | undefined;
  /** An «Info:» of how the person arrived, in the same place, until they send the form. */
  arrivalId?: SignInArrivalId | undefined;
  /** What is not available where the person comes from, who signs in to know if it is theirs. */
  checks?: 'recipe' | 'collection' | undefined;
  /**
   * The email that the field starts with, as the one written on c4 when it created the account and
   * could not sign it in (D-SIGNUPAFTER201). The field keeps what the person writes after it.
   */
  email?: string | undefined;
  /** What the person wrote, each time the form is sent. */
  onSubmit: (credentials: Credentials) => void;
  /**
   * «¿Olvidaste tu contraseña?» was pressed, as the router would take it: the email written, for
   * the screen to take to c8 (WCAG 3.3.7). The view does not follow the link itself.
   */
  onForgotPassword: (email: string) => void;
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
export function SignInView({
  sending,
  errorId,
  arrivalId,
  checks,
  email,
  onSubmit,
  onForgotPassword,
}: SignInViewProps) {
  const message = sending ? 'sesion.iniciar.enviando' : (errorId ?? arrivalId);

  function send(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    // A text field always gives text, never a file.
    onSubmit({ email: form.get('email') as string, password: form.get('password') as string });
  }

  // Before the router sees the click on «¿Olvidaste tu contraseña?», which would open c8 without
  // the email: the screen opens it with the email instead. `Link` of `shared/ui` takes no state, and
  // the field holds what was written, so it is read here, at the click, as the form is when sent. A
  // click with a modifier key or another button stays the browser's, as the router leaves it.
  function forgot(event: MouseEvent<HTMLFormElement>) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) {
      return;
    }
    const toResetPassword = event.nativeEvent
      .composedPath()
      .some(
        (node) =>
          node instanceof HTMLAnchorElement && node.getAttribute('href') === RESET_PASSWORD_PATH,
      );
    if (!toResetPassword) return;
    event.preventDefault();
    onForgotPassword(new FormData(event.currentTarget).get('email') as string);
  }

  return (
    <form noValidate onSubmit={send} onClickCapture={forgot}>
      <FormPage titleId="sesion.iniciar.titulo" leadId={checks && CHECK_LEADS[checks]}>
        <FormPageGroup>
          <TextField
            kind="email"
            name="email"
            labelId="cuenta.campo.correo"
            defaultValue={email ?? ''}
          />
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
