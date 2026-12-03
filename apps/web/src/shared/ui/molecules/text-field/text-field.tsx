import { useId, useState, type InputHTMLAttributes } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { CodedError } from '../../../errors/coded-error';
import { CODES } from '../../../errors/codes';
import type { MessageId } from '../../../i18n/message-ids';
import { Icon } from '../../atoms/icon/icon';
import { Status } from '../status/status';
import styles from './text-field.module.css';

/** What a kind sets on the input, for the browser, the keyboard and a password manager. */
type KindAttributes = Pick<
  InputHTMLAttributes<HTMLInputElement>,
  'autoComplete' | 'inputMode' | 'autoCapitalize' | 'autoCorrect' | 'spellCheck'
> & { type: 'text' | 'email' | 'password' };

/**
 * No capitals, no corrections and no marks of spelling, so that what is written is taken as it is:
 * a code, an address, an alias or a password. A password needs it too, because it is plain text
 * while it shows, and a keyboard would capitalize or correct it, or send it to be spell-checked.
 */
const AS_WRITTEN = { autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false } as const;

/**
 * The kinds of field (G2 § 15, «Puntos abiertos»; WCAG 1.3.5), each with a combination of
 * attributes that fits, so that no screen can put together one that does not. The purposes are
 * tokens of the autofill standard of HTML, which the types of `autoComplete` check:
 *
 * - `text`: plain text, as the details of 14b; the browser does as it always did.
 * - `email`: the address of the account, which is its username, so `username`, as the sign-in and
 *   sign-up forms of Chromium's guide have it: the password manager pairs it with the password,
 *   which HTML defines «for the account identified by the username field». Both `username` and
 *   `email` belong to HTML's group of the username, which includes `type="email"`.
 * - `current-password`: the password of the account, to sign in (c1) or to delete it (c14).
 * - `new-password`: a password that is being chosen (c4 and c9), so the manager can suggest one.
 * - `code`: the code of an invitation (c4), used once, so `off`, which HTML keeps for «a value that
 *   will never be reused».
 * - `alias`: the public name of the account (c4 and c11), so `nickname`: «screen name, handle».
 */
const KINDS = {
  text: { type: 'text' },
  email: { type: 'email', autoComplete: 'username', inputMode: 'email', ...AS_WRITTEN },
  'current-password': { type: 'password', autoComplete: 'current-password', ...AS_WRITTEN },
  'new-password': { type: 'password', autoComplete: 'new-password', ...AS_WRITTEN },
  code: { type: 'text', autoComplete: 'off', ...AS_WRITTEN },
  alias: { type: 'text', autoComplete: 'nickname', ...AS_WRITTEN },
} as const satisfies Record<string, KindAttributes>;

/** What a field asks for: plain text, the address, a password, the code or the alias. */
export type TextFieldKind = keyof typeof KINDS;

function isKind(kind: string): kind is TextFieldKind {
  return Object.hasOwn(KINDS, kind);
}

/**
 * The text that it holds comes in one of two ways. A page that keeps the text gives `value` and
 * `onChange`; one that only reads it at the end gives, at most, `defaultValue`. Never both: with both,
 * one of the two texts is lost, and a `value` without `onChange` could never change.
 */
type ValueProps =
  | {
      /** What it holds, for a page that keeps the text. */
      value: string;
      /** Receives the text after each change. */
      onChange: (value: string) => void;
      defaultValue?: never;
    }
  | {
      value?: never;
      /** What it starts with, for a page that only reads the text at the end. */
      defaultValue?: string;
      /** Receives the text after each change. */
      onChange?: (value: string) => void;
    };

interface CommonProps {
  /**
   * The id in the catalog of its label, which is always its accessible name (D-FIELDLABEL), also
   * when it is out of sight. The hint never is.
   */
  labelId: MessageId;
  /** Hides the label from sight, never from assistive technology, where the screen already says it. */
  labelHidden?: boolean;
  /**
   * What it asks for, which sets its type and the purpose that the browser and a password manager
   * read: plain text, which it is unless told otherwise, the address of the account, the current
   * or a new password, the code of an invitation or the alias. A password has a button inside it
   * that shows what is written (D-PASSWORDEYE).
   */
  kind?: TextFieldKind;
  /** The id of a hint of what to write, shown while it is empty. */
  placeholderId?: MessageId;
  /** The id of the help text under it, which describes it. */
  helpId?: MessageId;
  /** The values of the help text, such as `{ max: 500 }` in `moderacion.reporte.detalles.ayuda`. */
  helpValues?: Record<string, string | number>;
  /**
   * The id of what is wrong with what was written. The field says that it is invalid, takes the
   * border of the error state and is described by the error, which a `Status` shows under it.
   */
  errorId?: MessageId;
  /**
   * Looks inactive and says so, but keeps the focus and cannot be written in, as G2 draws the field
   * of Chef AI with no recipes left (15e).
   */
  inactive?: boolean;
  name?: string;
  /**
   * The most characters that it takes, such as the 500 of the details of 14b, which its help text
   * says. The browser stops there, so the limit cannot be passed and needs no error (D-FIELDLIMIT).
   */
  maxLength?: number;
}

export type TextFieldProps = CommonProps & ValueProps;

/**
 * The two mistakes that `ValueProps` refuses, for props that arrive untyped, such as from a control
 * of Storybook or from data: so they are read here as loosely as such a caller can send them.
 */
function checkValueProps({
  value,
  defaultValue,
  onChange,
}: {
  value?: string;
  defaultValue?: string;
  onChange?: unknown;
}): void {
  if (value === undefined) return;
  if (defaultValue !== undefined) throw new CodedError(CODES.TEXT_FIELD_VALUE_AND_DEFAULT_VALUE);
  if (onChange === undefined) throw new CodedError(CODES.TEXT_FIELD_VALUE_WITHOUT_ON_CHANGE);
}

/**
 * A text field of G2 of one line, with its label from the catalog, its help text and its error
 * (G2 § 1 and annex B, the board's `.field`; the PO's decisions of 17/11/2026). Its height comes from
 * its content: the line of `body`, its padding and its border. The field of several lines waits for
 * its first screen, the report sheet (14b). The error is mounted from the start, as a `Status` with
 * no message, so that a screen reader announces it when it arrives (G2 § 0.5). Given its text in
 * both ways at once, which can only arrive untyped, it throws `TEXT_FIELD_VALUE_AND_DEFAULT_VALUE`
 * or `TEXT_FIELD_VALUE_WITHOUT_ON_CHANGE`, and given a kind that is none of its own,
 * `TEXT_FIELD_KIND_UNKNOWN`.
 *
 * A password field has, inside it, at the end of its line, the button of D-PASSWORDEYE (G2 § 0.2,
 * «Campo de texto»): a header icon button with an eye, always named «Mostrar la contraseña», which
 * says with `aria-pressed` whether what is written shows. It never starts pressed. Pressing it only
 * turns the password into plain text and back: what is written does not change, the page is told of
 * no change, and the focus stays on the button. It is never a button that sends the form.
 */
export function TextField({
  labelId,
  labelHidden = false,
  kind = 'text',
  placeholderId,
  helpId,
  helpValues,
  errorId,
  inactive = false,
  name,
  maxLength,
  value,
  defaultValue,
  onChange,
}: TextFieldProps) {
  const intl = useIntl();
  const id = useId();
  const [shown, setShown] = useState(false);
  checkValueProps({ value, defaultValue, onChange });
  if (!isKind(kind)) throw new CodedError(CODES.TEXT_FIELD_KIND_UNKNOWN);
  const { type, ...purpose } = KINDS[kind];
  const password = type === 'password';
  const inputId = `${id}-input`;
  const helpTextId = `${id}-help`;
  const errorTextId = `${id}-error`;
  // The help text and then the error, in the order that they are read on the screen.
  const describedBy = [
    helpId === undefined ? undefined : helpTextId,
    errorId === undefined ? undefined : errorTextId,
  ].filter(Boolean);

  return (
    <div className={styles.field}>
      <label htmlFor={inputId} className={labelHidden ? styles.hiddenLabel : styles.label}>
        {intl.formatMessage({ id: labelId })}
      </label>
      <div className={styles.control}>
        <input
          id={inputId}
          // The same input all along, so that showing a password never clears what is written.
          type={password && shown ? 'text' : type}
          {...purpose}
          className={[styles.input, password ? styles.revealable : undefined]
            .filter(Boolean)
            .join(' ')}
          name={name}
          maxLength={maxLength}
          value={value}
          defaultValue={defaultValue}
          placeholder={
            placeholderId === undefined ? undefined : intl.formatMessage({ id: placeholderId })
          }
          readOnly={inactive}
          aria-disabled={inactive || undefined}
          aria-invalid={errorId === undefined ? undefined : true}
          aria-describedby={describedBy.length === 0 ? undefined : describedBy.join(' ')}
          onChange={(event) => onChange?.(event.target.value)}
        />
        {password && (
          <button
            type="button"
            className={styles.reveal}
            aria-pressed={shown}
            aria-controls={inputId}
            onClick={() => {
              setShown((now) => !now);
            }}
          >
            <Icon name={shown ? 'eye-off' : 'eye'} labelId="cuenta.campo.contrasena.mostrar" />
          </button>
        )}
      </div>
      {helpId !== undefined && (
        <p id={helpTextId} className={styles.help}>
          {intl.formatMessage({ id: helpId }, helpValues)}
        </p>
      )}
      <div className={errorId === undefined ? undefined : styles.error}>
        <Status tone="error" id={errorTextId}>
          {errorId !== undefined && <FormattedMessage id={errorId} />}
        </Status>
      </div>
    </div>
  );
}
