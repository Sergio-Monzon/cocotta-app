import { useEffect, useRef, type SubmitEvent } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import type { MessageId } from '../../shared/i18n/message-ids';
import { Button } from '../../shared/ui/atoms/button/button';
import { Link } from '../../shared/ui/atoms/link/link';
import { Status } from '../../shared/ui/molecules/status/status';
import { TextField } from '../../shared/ui/molecules/text-field/text-field';
import { FormPage, FormPageGroup } from '../../shared/ui/templates/form-page/form-page';
import { SIGN_IN_PATH } from '../sign-in/return-path';
import type { DeviceZone } from './device-zone';
import styles from './sign-up-view.module.css';

/** The fields of c4, in the order of the screen (G2 § 15, c4). */
const FIELDS = ['code', 'email', 'password', 'alias'] as const;

export type SignUpField = (typeof FIELDS)[number];

/** The errors of the form of c4 (c5 and c6), above «Crear la cuenta». */
export type SignUpErrorId = Extract<MessageId, 'comun.sin_conexion' | 'comun.error_servidor'>;

/** The errors of a field of c4: the code, the address, the password and the alias, each its own. */
export type SignUpFieldErrorId = Extract<
  MessageId,
  | `alta.codigo.error.${string}`
  | `alta.correo.error.${string}`
  | `cuenta.correo.error.${string}`
  | `cuenta.contrasena.error.${string}`
  | `alias.error.${string}`
>;

/** The error of each field of c4, when the answer gave it one (c5 and c6). */
export type SignUpFieldErrors = Partial<Record<SignUpField, SignUpFieldErrorId>>;

export interface SignUpViewProps {
  /** The zone of the device, which c4 names and does not ask for (D-TZ). */
  zone: DeviceZone;
  /** While it creates the account: «Crear la cuenta» is inactive, and «Info:» says so (c4). */
  sending: boolean;
  /** The error of the form, above «Crear la cuenta» (c5 and c6). */
  errorId?: SignUpErrorId | undefined;
  /**
   * The error of each field, as the answer said. A new object for each answer that has any, so that
   * each one gives the focus to the first field of the screen with an error (G2 § 15).
   */
  fieldErrors?: SignUpFieldErrors | undefined;
}

/**
 * c4, «Crea tu cuenta» (G2 § 15), with its errors c5 and c6: the code of the invitation, the address,
 * the password and the alias, each with its help; the note of the zone of the device; the place of
 * the two slots of Legal; and then «Crear la cuenta» with the message of the form above it and
 * «¿Ya tienes cuenta? Inicia sesión». The template of a form page inside the screen's own form,
 * which the browser does not check (D-FORMPAGE). The fields hold what was written, so an error
 * keeps it; the view does not read them, since sending the form is T11.3's.
 */
export function SignUpView({ zone, sending, errorId, fieldErrors }: SignUpViewProps) {
  const intl = useIntl();
  const form = useRef<HTMLFormElement>(null);
  const message = sending ? 'alta.enviando' : errorId;

  // G2 § 15, «Accesibilidad»: at each answer with errors, the focus goes to the first field of the
  // screen that has one. The errors of the form go above the button, in the live regions.
  useEffect(() => {
    if (fieldErrors === undefined) return;
    for (const name of FIELDS) {
      if (fieldErrors[name] === undefined) continue;
      const field = form.current?.elements.namedItem(name);
      if (field instanceof HTMLInputElement) field.focus();
      return;
    }
  }, [fieldErrors]);

  // The zone is not asked: the note says which one `Intl` detected, with its identifier and the
  // name that `Intl` gives it, and that it is changed in Ajustes (D-TZ; D-TZPICK arrives with T12).
  const zoneText = intl.formatMessage(
    { id: 'ajustes.zona.valor' },
    { id: zone.id, nombre: zone.name },
  );

  function send(event: SubmitEvent<HTMLFormElement>) {
    // Sending the form is T11.3's: until then, it goes nowhere and the page does not reload.
    event.preventDefault();
  }

  return (
    <form ref={form} noValidate onSubmit={send}>
      <FormPage titleId="alta.titulo" leadId="alta.entradilla">
        <FormPageGroup>
          <TextField
            kind="code"
            name="code"
            labelId="alta.campo.codigo"
            helpId="alta.campo.codigo.ayuda"
            errorId={fieldErrors?.code}
          />
          <TextField
            kind="email"
            name="email"
            labelId="cuenta.campo.correo"
            helpId="alta.campo.correo.ayuda"
            errorId={fieldErrors?.email}
          />
          <TextField
            kind="new-password"
            name="password"
            labelId="cuenta.campo.contrasena"
            helpId="cuenta.campo.contrasena.ayuda"
            errorId={fieldErrors?.password}
          />
          <TextField
            kind="alias"
            lowercase
            name="alias"
            labelId="cuenta.campo.alias"
            helpId="cuenta.campo.alias.ayuda"
            errorId={fieldErrors?.alias}
          />
        </FormPageGroup>
        <FormPageGroup>
          <p className={styles.note}>
            <FormattedMessage id="alta.zona.nota" values={{ zona: zoneText }} />
          </p>
          {/* The place of the two slots of Legal, above «Crear la cuenta» (D-LEGALSLOT; G2-N19):
              the notice of art. 13, with the link to the policy and the checkbox that Legal asks
              for, never checked in advance, and the question of the age only if Legal asks for it.
              Their texts are Legal's (P-45 and P-46), so the slots stay empty, with no text and no
              control, and one item of the group, so that neither adds room of its own. */}
          <div className={styles.legal} />
          <div className={styles.send}>
            {/* Always on the page, so that its live regions are there before the first message. */}
            <div className={message === undefined ? undefined : styles.message}>
              <Status tone={sending || errorId === undefined ? 'info' : 'error'}>
                {message === undefined ? undefined : <FormattedMessage id={message} />}
              </Status>
            </div>
            <Button type="submit" size="detail" labelId="alta.boton" inactive={sending} />
          </div>
          <Link href={SIGN_IN_PATH} labelId="alta.ya_tengo" />
        </FormPageGroup>
      </FormPage>
    </form>
  );
}
