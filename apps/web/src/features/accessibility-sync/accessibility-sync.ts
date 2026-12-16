// The choices of ACC-1 with the account (D-ACCSYNC, D-ACCSYNCFAIL and D-ACCSYNCAPI; ADR-0010). The
// device keeps and applies them through `public/theme.js`, as ever; this file carries them to the
// account and back, in `/me`:
//
// - At sign-in (c1, and c4 after its 201), an account without choices adopts those of the device;
//   one with choices rules, and they apply on the device; unless the device still has a change for
//   that same account that never reached it, which is newer, so it goes first.
// - Each change that the sheet applies goes to the account with `PATCH /me`, whole: the last wins.
// - A send that fails leaves the choices on the device, marked as pending for that account by its
//   uid, and says nothing. They go again with the next change, when the connection comes back, when
//   the page opens with that session, and when its email is verified.
//
// Opening the page with a session that already exists never applies the choices of the account:
// the device keeps what it has, and only sends what waits.
import { meResponseSchema } from '@cocotta/contracts';

import type { ApiClient } from '../../shared/api/client';
import { CodedError } from '../../shared/errors/coded-error';
import { CODES } from '../../shared/errors/codes';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import type {
  AccessibilityChoices,
  AccessibilityPreferences,
} from '../../shared/preferences/accessibility-preferences';
import type { Session, SessionState } from '../../shared/session/session';

export interface AccessibilitySync {
  /**
   * The person just signed in, and `GET /me` gave the choices of their account: `null` while it
   * has none, as a new account (D-ACCSYNC). Sends or applies as the header of this file says.
   */
  readonly signedIn: (accountChoices: AccessibilityChoices | null) => void;
  /** The device applied new choices: they go to the account of the session, if any. */
  readonly changed: () => void;
  /** Listens to the session and to the connection, until the returned function is called. */
  readonly follow: () => () => void;
}

interface SyncDependencies {
  /** The session of the page: who is signed in, and whether the API takes their changes. */
  readonly session: Pick<Session, 'state' | 'subscribe' | 'accountId'>;
  /** The client of the page, which signs each request with the token of the session. */
  readonly client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  readonly reportError?: ReportHandledError | undefined;
}

/** What `public/theme.js` offers. Without it, which only happens if it did not run, nothing syncs. */
const preferencesOfThePage = (): AccessibilityPreferences | undefined =>
  window.cocottaAccessibility;

/** `PATCH /me` needs a session that the API takes, with the email verified (D-PASSWORD). */
const accepted = (state: SessionState) =>
  state.status === 'signed-in' && state.emailVerified && !state.expired;

export function createAccessibilitySync({
  session,
  client,
  reportError,
}: SyncDependencies): AccessibilitySync {
  /** Whether a `PATCH /me` is on its way: only one at a time, so an older never lands last. */
  let sending = false;
  /** The account whose newer choices wait for the send on its way to end. */
  let sendAgainFor: string | undefined;
  /** The state that the session had last time it changed, to tell which change it was. */
  let previous = session.state();

  /** Sends the choices of the device to `account`, once. Never rejects. */
  async function put(preferences: AccessibilityPreferences, account: string): Promise<void> {
    const choices = preferences.read();
    // The client reads a success as JSON: a `SyntaxError` means that its body was something else, a
    // bug. Anything else is a request that never got an answer, or a token that the SDK could not
    // give: the choices wait, in silence.
    const reply = await client
      .PATCH('/me', { body: { accessibility: choices } })
      .catch((failure: unknown): 'unreadable' | 'unanswered' =>
        failure instanceof SyntaxError ? 'unreadable' : 'unanswered',
      );
    if (reply === 'unanswered') return;
    if (
      reply === 'unreadable' ||
      (reply.response.ok && !meResponseSchema.safeParse(reply.data).success)
    ) {
      reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
      return;
    }
    // An error status is the state of the API, which reports its own 500s; a 401 also ends the
    // session (c15). The choices wait for the next chance, never for a loop.
    if (!reply.response.ok) return;
    // The account confirmed these choices; a newer change that waits behind them for the same
    // account keeps the mark, even if the person signs out before it goes.
    if (sendAgainFor !== account) preferences.clearPending(account);
  }

  /** Marks the choices of the device as pending for the account of the session, and sends them. */
  function send(): void {
    const preferences = preferencesOfThePage();
    const account = session.accountId();
    if (preferences === undefined || account === undefined) return;
    // Marked before the request, so that a page closed meanwhile still sends them next time.
    preferences.markPending(account);
    if (!accepted(session.state())) return;
    if (sending) {
      sendAgainFor = account;
      return;
    }
    sending = true;
    void put(preferences, account).finally(() => {
      sending = false;
      const again = sendAgainFor;
      sendAgainFor = undefined;
      if (again !== undefined && again === session.accountId()) send();
    });
  }

  /** Sends the choices of the device if they wait for the account of the session. */
  function resume(): void {
    const account = session.accountId();
    if (account !== undefined && preferencesOfThePage()?.pendingAccount() === account) send();
  }

  return {
    signedIn(accountChoices) {
      const preferences = preferencesOfThePage();
      const account = session.accountId();
      if (preferences === undefined || account === undefined) return;
      const pending = preferences.pendingAccount();
      // Never for someone else: what waited for another account stays on the device, unsent.
      if (pending !== null && pending !== account) preferences.clearPending(pending);
      if (accountChoices === null || pending === account) {
        send();
        return;
      }
      preferences.save(accountChoices);
    },
    changed: send,
    follow() {
      function heard(): void {
        const before = previous;
        const now = session.state();
        previous = now;
        if (now.status !== 'signed-in') return;
        // The page opened with a session that the SDK kept, or the email of the person signed in
        // is verified now. A sign-in on c1 or c4 is neither: `signedIn` takes it.
        const opened = before.status === 'unknown';
        const verified =
          before.status === 'signed-in' && !before.emailVerified && now.emailVerified;
        if (opened || verified) resume();
      }
      const stop = session.subscribe(heard);
      window.addEventListener('online', resume);
      heard();
      return () => {
        stop();
        window.removeEventListener('online', resume);
      };
    },
  };
}
