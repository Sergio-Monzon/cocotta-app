import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { useHistoryState } from 'wouter/use-browser-location';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import type { AccessibilitySheetOpener } from '../accessibility-settings/accessibility-sheet-opener';
import {
  saveOnboardingAnswer,
  type OnboardingAnswer,
  type SaveFailureId,
} from '../onboarding/onboarding';
import { aliasChangedFrom } from '../change-alias/alias-state';
import { useSignOut } from '../session/use-sign-out';
import { SETTINGS_PATH, SIGN_IN_PATH, SIGNED_OUT_STATE } from '../sign-in/return-path';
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
 * c11 saved the alias it comes here with the new one in the state of the history, and Ajustes says
 * «Hecho:» under the alias (G2 § 15); once it is read, the history lets it go.
 */
export function SettingsContainer({
  client,
  reportError,
  accessibilitySheet,
}: SettingsContainerProps) {
  const { leaving, failed, signOut } = useSignOut(reportError);
  const [, navigate] = useLocation();
  // The alias that c11 saved, from the state of the history, read once so that «Hecho:» stays while
  // the page is open. Then the entry of c10 lets it go, so that going back and forth brings it back no
  // more. Its address never had it.
  const arrived = useHistoryState<unknown>();
  const [aliasDone] = useState(() => aliasChangedFrom(arrived));
  useEffect(() => {
    if (aliasDone !== undefined) navigate(SETTINGS_PATH, { replace: true });
  }, [aliasDone, navigate]);
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  // «Hecho:» arrives one render after the account, so that its live region is already on the page,
  // empty, when the message goes in, and a screen reader announces it.
  const [aliasShown, setAliasShown] = useState<string>();
  useEffect(() => {
    if (load.status === 'loaded' && aliasDone !== undefined) setAliasShown(aliasDone);
  }, [load.status, aliasDone]);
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
      loadFailureId={load.status === 'failed' ? load.errorId : undefined}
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
