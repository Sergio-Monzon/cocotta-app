import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import type { AccessibilitySheetOpener } from '../accessibility-settings/accessibility-sheet-opener';
import {
  saveOnboardingAnswer,
  type OnboardingAnswer,
  type SaveFailureId,
} from '../onboarding/onboarding';
import {
  clearSavedAlias,
  markChangeAliasOpenedFromSettings,
  peekSavedAlias,
} from '../change-alias/alias-state';
import { clearSavedAvatar, peekSavedAvatar } from '../change-avatar/avatar-state';
import {
  DELETE_ACCOUNT_PATH,
  DELETION_FROM_SETTINGS_STATE,
} from '../delete-account/delete-account-route';
import { loadProfile } from '../recipes/recipes';
import { useSignOut } from '../session/use-sign-out';
import { SIGN_IN_PATH, SIGNED_OUT_STATE } from '../sign-in/return-path';
import { deviceZone } from '../sign-up/device-zone';
import {
  loadAccount,
  namedZone,
  offersDeviceZone,
  saveTimeZone,
  type AccountOutcome,
} from './settings';
import { SettingsView, type SettingsAccount } from './settings-view';

interface SettingsContainerProps {
  /** The API client of the page, which signs its requests with the token of the session. */
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
  /** Opens the one accessibility sheet of the page, the one the header owns (D-ACCSYNC). */
  accessibilitySheet: AccessibilitySheetOpener;
}

type Account = Extract<AccountOutcome, { ok: true }>['account'];

/** The account: still arriving, read, or not readable, for the reason that the screen says. */
type Load =
  | { readonly status: 'loading' }
  | { readonly status: 'failed'; readonly errorId: SaveFailureId }
  | { readonly status: 'loaded'; readonly account: Account };

/** The choice of 17a that is being saved, and what the last one left under the options. */
interface AnswerState {
  /** The option the person chose, shown while it is saved; the saved one once it fails. */
  readonly choosing?: OnboardingAnswer;
  readonly status?: 'done' | SaveFailureId;
}

interface ZoneState {
  readonly saving: boolean;
  readonly failureId?: SaveFailureId;
}

/**
 * Ajustes at `/settings`, behind `RequireSession`, which only lets in an account whose email is
 * verified, and leaves everything on screen to the view (ADR-0004). It reads `GET /me` once, and
 * saves each change at once, with no «Guardar»: the answer of onboarding when it is chosen
 * (D-ONBOARDINGAJUSTES) and the zone of the device when it is asked for (D-TZPICK). «Cerrar
 * sesión» signs out on this device, and c1 then says so (D-AUTHEXTRA). «Abrir los ajustes de
 * accesibilidad» asks the page to open its one sheet, and the focus comes back to that button. When
 * c11 saved the alias it hands the new one over in memory, and Ajustes says «Hecho:» under the alias
 * (G2 § 15); once it is read, it is let go. Following «Cambiar el alias» marks that c11 opens from
 * here, so that its «Cancelar» and its save go back in the history. Following «Borrar la cuenta»
 * opens c13 with the mark of Ajustes in its entry of the history, for its «Volver» and the
 * «Cancelar» of c14 (ADR-0012).
 */
export function SettingsContainer({
  client,
  reportError,
  accessibilitySheet,
}: SettingsContainerProps) {
  const [, navigate] = useLocation();
  const { leaving, failed, signOut } = useSignOut(reportError);
  // The alias that c11 saved, handed over in memory, read once so that «Hecho:» stays while the page
  // is open. Then it is let go, so that a later visit of c10 never says it again.
  const [aliasDone] = useState(peekSavedAlias);
  const [avatarDone] = useState(peekSavedAvatar);
  useEffect(() => {
    clearSavedAlias();
    clearSavedAvatar();
  }, []);
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  // «Hecho:» arrives one render after the account, so that its live region is already on the page,
  // empty, when the message goes in, and a screen reader announces it.
  const [aliasShown, setAliasShown] = useState<string>();
  const [avatarShown, setAvatarShown] = useState(false);
  useEffect(() => {
    if (load.status !== 'loaded') return;
    if (aliasDone !== undefined) setAliasShown(aliasDone);
    setAvatarShown(avatarDone);
  }, [load.status, aliasDone, avatarDone]);
  // Its own request, after the account: nothing else waits for it, and a failure only leaves its place
  // empty.
  const alias = load.status === 'loaded' ? load.account.alias : undefined;
  const [hasProfile, setHasProfile] = useState<boolean>();
  useEffect(() => {
    if (alias === undefined) return;
    let current = true;
    void loadProfile({ client, reportError }, alias).then(({ kind }) => {
      if (current && kind !== 'failed') setHasProfile(kind === 'loaded');
    });
    return () => {
      current = false;
    };
  }, [client, reportError, alias]);
  const [answer, setAnswer] = useState<AnswerState>({});
  const [zone, setZone] = useState<ZoneState>({ saving: false });
  // The zone of the device is read once, as c4 does, so that the screen does not change by itself.
  const [device] = useState(deviceZone);
  // One save of each at a time. Refs, and not the state, so that two presses before React renders
  // the inactive control still save once.
  const savingAnswer = useRef(false);
  const savingZone = useRef(false);
  const onScreen = useOnScreen();

  useEffect(() => {
    let current = true;
    void loadAccount({ client, reportError }).then((outcome) => {
      if (!current) return;
      setLoad(
        outcome.ok
          ? { status: 'loaded', account: outcome.account }
          : { status: 'failed', errorId: outcome.errorId },
      );
    });
    return () => {
      current = false;
    };
  }, [client, reportError]);

  async function chooseAnswer(chosen: OnboardingAnswer) {
    if (savingAnswer.current || load.status !== 'loaded') return;
    savingAnswer.current = true;
    setAnswer({ choosing: chosen });
    const outcome = await saveOnboardingAnswer({ client, reportError }, chosen);
    savingAnswer.current = false;
    if (!onScreen.current) return;
    if (outcome.saved) {
      setLoad((now) =>
        now.status === 'loaded'
          ? { status: 'loaded', account: { ...now.account, onboardingAnswer: chosen } }
          : now,
      );
      setAnswer({ status: 'done' });
      return;
    }
    // Back to the option that was saved, with the error under it.
    setAnswer({ status: outcome.errorId });
  }

  async function useDeviceZone() {
    if (savingZone.current) return;
    savingZone.current = true;
    setZone({ saving: true });
    const outcome = await saveTimeZone({ client, reportError }, device.id);
    savingZone.current = false;
    if (!onScreen.current) return;
    if (outcome.ok) {
      // Only the zone, on the latest state: the answer may have been saved meanwhile, and this
      // reply brings the account as it was when it left.
      const { timeZone, pendingTimeZone } = outcome.account;
      setLoad((now) =>
        now.status === 'loaded'
          ? { status: 'loaded', account: { ...now.account, timeZone, pendingTimeZone } }
          : now,
      );
      setZone({ saving: false });
      return;
    }
    setZone({ saving: false, failureId: outcome.errorId });
  }

  let account: SettingsAccount | undefined;
  if (load.status === 'loaded') {
    const { account: me } = load;
    account = {
      alias: me.alias,
      avatar: me.avatar,
      avatarDone: avatarShown,
      aliasChange: me.aliasChange,
      aliasDone: aliasShown,
      answer: answer.choosing ?? me.onboardingAnswer ?? undefined,
      answerSaving: answer.choosing !== undefined,
      answerStatus: answer.status,
      zone: namedZone(me.timeZone),
      pendingZone:
        me.pendingTimeZone === null
          ? undefined
          : { zone: namedZone(me.pendingTimeZone.timeZone), startsOn: me.pendingTimeZone.startsOn },
      deviceZone: offersDeviceZone(device.id, me) ? device : undefined,
      zoneSaving: zone.saving,
      zoneFailureId: zone.failureId,
    };
  }

  return (
    <SettingsView
      leaving={leaving}
      failed={failed}
      account={account}
      hasProfile={hasProfile}
      loadFailureId={load.status === 'failed' ? load.errorId : undefined}
      onChangeAlias={markChangeAliasOpenedFromSettings}
      onDeleteAccount={() => {
        navigate(DELETE_ACCOUNT_PATH, { state: DELETION_FROM_SETTINGS_STATE });
      }}
      onSignOut={() => {
        signOut({ href: SIGN_IN_PATH, state: SIGNED_OUT_STATE });
      }}
      onChooseAnswer={(chosen) => {
        void chooseAnswer(chosen);
      }}
      onUseDeviceZone={() => {
        void useDeviceZone();
      }}
      onOpenAccessibility={(button) => {
        accessibilitySheet.open(button);
      }}
    />
  );
}
