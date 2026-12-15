// The addresses of the two steps of deleting the account (G2 § 15, c13 and c14; ADR-0012), and the
// marks that their entries of the history carry. «Volver» of c13 and «Cancelar» of c14 go back to
// the entry of Ajustes that the history already has, when there is one, instead of adding another.
// The mark goes in the state of the entry itself, so that the browser's «Atrás» from c14 to c13, a
// reload or «Adelante» still know how far back Ajustes is. It says nothing about a person: only
// which screen opened which (ADR-0012).

/** The address of c13, «Borrar la cuenta», which the link at the end of Ajustes opens. */
export const DELETE_ACCOUNT_PATH = '/settings/delete-account';

/** The address of c14, «Confirma que eres tú», which «Continuar» of c13 opens. */
export const CONFIRM_DELETION_PATH = '/settings/delete-account/confirm';

const FROM_SETTINGS = 'deletion-from-settings';
const CONFIRMATION = 'deletion-confirmation';
const CONFIRMATION_FROM_SETTINGS = 'deletion-confirmation-from-settings';

/** The state of the entry of c13 opened from «Borrar la cuenta» of Ajustes: Ajustes is one back. */
export const DELETION_FROM_SETTINGS_STATE = Object.freeze({ cocotta: FROM_SETTINGS });

const CONFIRMATION_STATE = Object.freeze({ cocotta: CONFIRMATION });
const CONFIRMATION_FROM_SETTINGS_STATE = Object.freeze({ cocotta: CONFIRMATION_FROM_SETTINGS });

/**
 * The state of the entry of c14, which «Continuar» of c13 opens: whether c13 itself was opened from
 * Ajustes, so that Ajustes is two entries back.
 */
export function confirmationState(fromSettings: boolean): Readonly<{ cocotta: string }> {
  return fromSettings ? CONFIRMATION_FROM_SETTINGS_STATE : CONFIRMATION_STATE;
}

/** The mark `cocotta` of the state of an entry, or nothing. */
function markOf(state: unknown): unknown {
  return typeof state === 'object' && state !== null && 'cocotta' in state
    ? state.cocotta
    : undefined;
}

/** Whether c13 was opened from Ajustes, from the state of its entry of the history. */
export function openedFromSettings(state: unknown): boolean {
  return markOf(state) === FROM_SETTINGS;
}

/**
 * How c14 was opened, from the state of its entry: from c13 opened from Ajustes (`settings`), from
 * c13 opened another way (`deletion`), or not from c13 at all (nothing).
 */
export function confirmationOrigin(state: unknown): 'settings' | 'deletion' | undefined {
  const mark = markOf(state);
  if (mark === CONFIRMATION_FROM_SETTINGS) return 'settings';
  if (mark === CONFIRMATION) return 'deletion';
  return undefined;
}
