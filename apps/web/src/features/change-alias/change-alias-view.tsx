import { useEffect, useRef, type SubmitEvent } from 'react';
import { FormattedMessage } from 'react-intl';

import { Button } from '../../shared/ui/atoms/button/button';
import { Status } from '../../shared/ui/molecules/status/status';
import { TextField } from '../../shared/ui/molecules/text-field/text-field';
import { FormPage, FormPageGroup } from '../../shared/ui/templates/form-page/form-page';
import { dayOf } from '../settings/settings';
import { ALIAS_SIGIL } from './alias-state';
import type { AliasFieldErrorId, ChangeAliasFailure } from './change-alias';
import styles from './change-alias-view.module.css';

export interface ChangeAliasViewProps {
  /** The alias of now, in its stored form, which the notice names. Without it, only «Cancelar» shows. */
  alias?: string | undefined;
  /** While it saves: «Guardar el alias» is inactive. G2 gives c11 no «Info:» for it. */
  sending: boolean;
  /** The error of the form, above «Guardar el alias», or why the account could not be read. */
  failure?: ChangeAliasFailure | undefined;
  /**
   * The error of the field of the alias. A new object for each answer that has it, so that each one
   * gives the field the focus (G2 § 15, «Accesibilidad»).
   */
  fieldError?: { readonly id: AliasFieldErrorId } | undefined;
  /** What the person wrote, already in lowercase, each time the form is sent. */
  onSubmit: (alias: string) => void;
  /** «Cancelar» was pressed: back to c10, with nothing sent. */
  onCancel: () => void;
}

/**
 * c11, «Cambiar el alias» (G2 § 15): the title; the «Aviso:» of what happens, before the field; the
 * field of the alias, with its help and its errors; and «Guardar el alias» with the message of the
 * form above it, and «Cancelar». The template of a form page inside the screen's own form, which the
 * browser does not check (D-FORMPAGE). The field holds what was written, and the view only reads it
 * when the form is sent.
 *
 * Until the account is read, or when it cannot be, the notice cannot name the alias of now: the
 * title and «Cancelar» stay, with the failure above it, so that there is always a way out.
 */
export function ChangeAliasView({
  alias,
  sending,
  failure,
  fieldError,
  onSubmit,
  onCancel,
}: ChangeAliasViewProps) {
  const form = useRef<HTMLFormElement>(null);

  // At each answer with the error of the field, the field takes the focus.
  useEffect(() => {
    if (fieldError === undefined) return;
    const field = form.current?.elements.namedItem('alias');
    if (field instanceof HTMLInputElement) field.focus();
  }, [fieldError]);

  function send(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // A text field always gives text, never a file.
    onSubmit(new FormData(event.currentTarget).get('alias') as string);
  }

  return (
    <form ref={form} noValidate onSubmit={send}>
      <FormPage titleId="alias.cambiar.titulo">
        {alias !== undefined && (
          <FormPageGroup>
            <Status tone="warning">
              <FormattedMessage id="alias.cambiar.aviso" values={{ alias: ALIAS_SIGIL + alias }} />
            </Status>
            <TextField
              kind="alias"
              lowercase
              name="alias"
              labelId="cuenta.campo.alias"
              helpId="cuenta.campo.alias.ayuda"
              errorId={fieldError?.id}
            />
          </FormPageGroup>
        )}
        <FormPageGroup>
          <div className={styles.send}>
            {/* Always on the page, so that its live regions are there before the first message. */}
            <div className={failure === undefined || sending ? undefined : styles.message}>
              <Status tone="error">
                {failure === undefined || sending ? undefined : (
                  <FormattedMessage
                    id={failure.id}
                    values={
                      failure.id === 'alias.cambiar.espera'
                        ? { fecha: dayOf(failure.firstAllowedOn) }
                        : undefined
                    }
                  />
                )}
              </Status>
            </div>
            {alias !== undefined && (
              <Button
                type="submit"
                size="detail"
                labelId="alias.cambiar.boton"
                inactive={sending}
              />
            )}
          </div>
          <Button variant="neutral" labelId="comun.cancelar" onClick={onCancel} />
        </FormPageGroup>
      </FormPage>
    </form>
  );
}
