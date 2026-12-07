import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import { SETTINGS_PATH } from '../sign-in/return-path';
import { loadAccount } from '../settings/settings';
import { aliasChangedState } from './alias-state';
import { changeAlias, type AliasFieldErrorId, type ChangeAliasFailure } from './change-alias';
import { ChangeAliasView } from './change-alias-view';

interface ChangeAliasContainerProps {
  /** The API client of the page, which signs its requests with the token of the session. */
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/** The alias of now, once `GET /me` has answered; otherwise why it could not be read, or nothing yet. */
type Load =
  | { readonly status: 'loading' }
  | { readonly status: 'failed'; readonly failure: ChangeAliasFailure }
  | { readonly status: 'loaded'; readonly alias: string };

interface Screen {
  sending: boolean;
  failure?: ChangeAliasFailure;
  fieldError?: { readonly id: AliasFieldErrorId };
}

/**
 * c11 at `/settings/alias`, behind `RequireSession`, which only lets in an account whose email is
 * verified, and leaves everything on screen to the view (ADR-0004). It reads `GET /me` once, for the
 * alias that the notice names, and sends `PATCH /me/alias` with what was written. Once it is saved,
 * it goes to c10 in the place of c11 in the history, with the new alias in the state of the history
 * and not in the address, so that c10 says «Hecho:». «Cancelar» goes there too, with nothing sent.
 * The account of the README gets the same screen, and the API refuses when it is saved
 * (D-READMEALIASWEB).
 */
export function ChangeAliasContainer({ client, reportError }: ChangeAliasContainerProps) {
  const [, navigate] = useLocation();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [screen, setScreen] = useState<Screen>({ sending: false });
  // A second press, or Enter in the field, while it saves sends nothing. A ref, and not the state, so
  // that two presses before the page renders again still send once.
  const sending = useRef(false);
  const onScreen = useOnScreen();

  useEffect(() => {
    let current = true;
    void loadAccount({ client, reportError }).then((outcome) => {
      if (!current) return;
      setLoad(
        outcome.ok
          ? { status: 'loaded', alias: outcome.account.alias }
          : { status: 'failed', failure: { id: outcome.errorId } },
      );
    });
    return () => {
      current = false;
    };
  }, [client, reportError]);

  async function save(alias: string) {
    if (sending.current || load.status !== 'loaded') return;
    sending.current = true;
    setScreen({ sending: true });

    const outcome = await changeAlias({ client, reportError }, alias);
    // The person left c11 while it saved: the screen that closed has no state left to change.
    if (!onScreen.current) return;
    if (outcome.kind === 'changed') {
      // It stays held, and sends nothing more: c11 leaves the history, since going back to a form
      // for an alias that is now retired would only be refused.
      navigate(SETTINGS_PATH, { replace: true, state: aliasChangedState(outcome.alias) });
      return;
    }
    sending.current = false;
    setScreen(
      outcome.kind === 'field-error'
        ? { sending: false, fieldError: { id: outcome.errorId } }
        : { sending: false, failure: outcome.failure },
    );
  }

  return (
    <ChangeAliasView
      alias={load.status === 'loaded' ? load.alias : undefined}
      sending={screen.sending}
      failure={load.status === 'failed' ? load.failure : screen.failure}
      fieldError={screen.fieldError}
      onSubmit={(alias) => {
        void save(alias);
      }}
      onCancel={() => {
        navigate(SETTINGS_PATH, { replace: true });
      }}
    />
  );
}
