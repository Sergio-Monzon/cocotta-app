import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Router, Switch } from 'wouter';

import { RequireSession } from '../../../src/app/route-guard';
import { ConfirmDeletionContainer } from '../../../src/features/delete-account/confirm-deletion-container';
import { confirmationState } from '../../../src/features/delete-account/delete-account-route';
import { ACCOUNT_DELETED_STATE } from '../../../src/features/sign-in/return-path';
import { emptyDraft } from '../../../src/features/recipes/recipe-draft';
import { copyOf, keepCopy } from '../../../src/features/cooking/cook-copy';
import {
  forgetAllUnsaved,
  keepUnsaved,
  unsavedRecipes,
} from '../../../src/features/recipes/unsaved-recipes';
import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession } from '../../../src/shared/session/session';
import { SessionProvider } from '../../../src/shared/session/session-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';
import { FAKE_UID, fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

const PASSWORD = 'tomate azul lunes cuchara';
const OFFLINE = 'sin conexión. Lo que has escrito sigue aquí';
const SERVER = 'algo ha fallado por nuestra parte. Vuelve a intentarlo en un rato.';

type Answer = (request: Request) => Promise<Response>;

const deleted: Answer = () => Promise.resolve(new Response(null, { status: 204 }));
const refusal = (statusCode: number, code: string) =>
  Promise.resolve(Response.json({ statusCode, code }, { status: statusCode }));

/**
 * c14 at its address, as the app has it: behind `RequireSession`, with a verified person, in the
 * browser's own history, whose entry has `state`: by default, opened from c13 opened from Ajustes.
 */
async function openConfirmation({
  answer = deleted,
  state = confirmationState(true),
}: { answer?: Answer; state?: unknown } = {}) {
  const fetch = vi.fn<Answer>(answer);
  vi.stubGlobal('fetch', fetch);
  window.history.replaceState(state, '', '/settings/delete-account/confirm');
  const identity = fakeIdentity();
  const reportError = vi.fn<ReportHandledError>();
  const session = createSession(() => Promise.resolve(identity.auth), reportError);
  const client = createApiClient('http://api.test', session);
  render(
    <AppIntlProvider>
      <SessionProvider session={session}>
        <Router>
          <ScreenFocus>
            <Switch>
              <Route path="/settings/delete-account/confirm">
                <RequireSession>
                  <ConfirmDeletionContainer client={client} reportError={reportError} />
                </RequireSession>
              </Route>
              <Route path="/settings/delete-account">
                <p>Deletion screen</p>
              </Route>
              <Route path="/settings">
                <p>Settings screen</p>
              </Route>
              <Route path="/sign-in">
                <p>Sign-in screen</p>
              </Route>
            </Switch>
          </ScreenFocus>
        </Router>
      </SessionProvider>
    </AppIntlProvider>,
  );
  await act(settle);
  act(() => {
    identity.emit(fakeUser());
  });
  return { fetch, identity, reportError };
}

// A hidden password has no role, and «Mostrar la contraseña» also says «contraseña».
const field = () => screen.getByLabelText('Contraseña', { exact: true });
const deleteButton = () => screen.getByRole('button', { name: 'Borrar la cuenta' });
const cancelButton = () => screen.getByRole('button', { name: 'Cancelar' });

function write(text: string) {
  fireEvent.change(field(), { target: { value: text } });
}

function send() {
  fireEvent.submit(field().closest('form') as HTMLFormElement);
}

/** The requests that reached the API. */
function requests(fetch: ReturnType<typeof vi.fn<Answer>>) {
  return fetch.mock.calls.map(([request]) => request);
}

/** The alert that has a message: the page keeps the empty ones of its states, to announce them. */
function shownAlert() {
  const shown = screen.getAllByRole('alert').filter((alert) => alert.textContent !== '');
  expect(shown).toHaveLength(1);
  return shown[0] as HTMLElement;
}

/** Whether `first` comes before `second` in the page. */
function before(first: Node, second: Node): boolean {
  return (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

// G2 § 15, c14, the second step (D-DELETE, D-DELETESCREENS): the password again, «Cancelar»
// (neutral) and «Borrar la cuenta» (serious), with its errors; then c1 with «Info: hemos borrado tu
// cuenta.». What `deleteAccount` does with each answer is tested with it; here, what the screen shows.
describe('ConfirmDeletionContainer', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.history.replaceState(null, '', '/');
  });

  it('shows the title, the lead, the password field and the two buttons, «Cancelar» first', async () => {
    const { fetch } = await openConfirmation();

    expect(screen.getByRole('heading', { level: 1, name: 'Confirma que eres tú' })).toBeDefined();
    expect(
      screen.getByText(
        'Escribe tu contraseña. Al pulsar «Borrar la cuenta», la borramos en ese momento.',
      ),
    ).toBeDefined();
    expect(field().getAttribute('type')).toBe('password');
    expect(field().getAttribute('autocomplete')).toBe('current-password');
    expect(field().getAttribute('aria-invalid')).toBeNull();
    expect(before(field(), cancelButton())).toBe(true);
    expect(before(cancelButton(), deleteButton())).toBe(true);
    expect(deleteButton().getAttribute('type')).toBe('submit');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('opened without passing c13, goes to c13 in its place in the history, with nothing sent', async () => {
    const length = window.history.length;
    const { fetch, identity } = await openConfirmation({ state: null });

    await screen.findByText('Deletion screen');
    expect(window.location.pathname).toBe('/settings/delete-account');
    expect(window.history.length).toBe(length);
    expect(window.history.state).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
    expect(identity.auth.reauthenticate).not.toHaveBeenCalled();
  });

  it('checks the password, deletes the account and opens c1 with the state of a deleted account', async () => {
    keepUnsaved(FAKE_UID, { key: 'a', recipeId: null, draft: emptyDraft() });
    keepCopy({ id: 'r', account: FAKE_UID, title: 'Tarta', steps: ['Bate.'] });
    const { fetch, identity } = await openConfirmation();
    write(PASSWORD);

    await act(async () => {
      send();
      await settle();
    });

    await screen.findByText('Sign-in screen');
    expect(identity.auth.reauthenticate).toHaveBeenCalledExactlyOnceWith(PASSWORD);
    const sent = requests(fetch);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.method).toBe('DELETE');
    expect(new URL(sent[0]?.url ?? '').pathname).toBe('/me');
    expect(window.location.pathname).toBe('/sign-in');
    expect(window.history.state).toEqual(ACCOUNT_DELETED_STATE);
    expect(identity.auth.signOut).toHaveBeenCalledOnce();
    // D-FORMRECOVERY: nothing of the account stays in the browser.
    expect(unsavedRecipes(FAKE_UID)).toHaveLength(0);
    expect(copyOf('r', FAKE_UID)).toBeUndefined();
    forgetAllUnsaved(FAKE_UID);
  });

  it('keeps «Borrar la cuenta» inactive but focusable while it deletes, says so, and deletes once', async () => {
    const { identity } = await openConfirmation({ answer: () => new Promise(() => undefined) });
    write(PASSWORD);

    await act(async () => {
      send();
      await settle();
    });
    send();
    await act(settle);

    expect(deleteButton().getAttribute('aria-disabled')).toBe('true');
    expect(deleteButton().hasAttribute('disabled')).toBe(false);
    expect(
      screen
        .getAllByRole('status')
        .some((status) => status.textContent === 'Info: borrando la cuenta…'),
    ).toBe(true);
    // «Info:» goes above «Borrar la cuenta», as the messages of the form (G2 § 15, «Anatomía»).
    const info = screen.getByText('borrando la cuenta…');
    expect(before(info, deleteButton())).toBe(true);
    expect(identity.auth.reauthenticate).toHaveBeenCalledOnce();
  });

  it('says under the field that the password is not correct, gives it the focus, and sends nothing', async () => {
    const { fetch, identity } = await openConfirmation();
    identity.auth.reauthenticate.mockRejectedValueOnce(
      new CodedError(CODES.IDENTITY_CREDENTIALS_REJECTED),
    );
    write('otra cosa que no es');

    await act(async () => {
      send();
      await settle();
    });

    expect(shownAlert().textContent).toBe('Error: la contraseña no es correcta.');
    expect(field().getAttribute('aria-invalid')).toBe('true');
    expect(field().getAttribute('aria-describedby')).toContain(shownAlert().querySelector('p')?.id);
    expect(document.activeElement).toBe(field());
    expect(before(field(), shownAlert())).toBe(true);
    expect(before(shownAlert(), cancelButton())).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe('/settings/delete-account/confirm');
    // What was written stays, so that it can be corrected.
    expect((field() as HTMLInputElement).value).toBe('otra cosa que no es');
    expect(deleteButton().getAttribute('aria-disabled')).toBeNull();
  });

  it('gives the field the focus again at each wrong password', async () => {
    const { identity } = await openConfirmation();
    identity.auth.reauthenticate.mockRejectedValue(
      new CodedError(CODES.IDENTITY_CREDENTIALS_REJECTED),
    );
    write('una');
    await act(async () => {
      send();
      await settle();
    });
    deleteButton().focus();

    await act(async () => {
      send();
      await settle();
    });

    expect(document.activeElement).toBe(field());
  });

  it.each([
    [
      'the account of the README',
      () => refusal(403, 'ACCOUNT_PROTECTED'),
      'Error: esta es la cuenta de demostración del README y no se puede borrar.',
    ],
    ['no connection', () => Promise.reject(new TypeError('Failed to fetch')), `Error: ${OFFLINE}`],
    ['an error of the API', () => refusal(503, 'ACCOUNT_DELETION_BUSY'), `Error: ${SERVER}`],
  ] as const)(
    'says what failed with %s above «Borrar la cuenta», and stays',
    async (_name, answer, text) => {
      const { identity } = await openConfirmation({ answer });
      write(PASSWORD);

      await act(async () => {
        send();
        await settle();
      });

      expect(shownAlert().textContent).toContain(text);
      expect(before(cancelButton(), shownAlert())).toBe(true);
      expect(before(shownAlert(), deleteButton())).toBe(true);
      expect(field().getAttribute('aria-invalid')).toBeNull();
      expect(window.location.pathname).toBe('/settings/delete-account/confirm');
      expect(identity.auth.signOut).not.toHaveBeenCalled();
      expect(deleteButton().getAttribute('aria-disabled')).toBeNull();
    },
  );

  it('says that there were too many tries, with the text of c1', async () => {
    const { identity } = await openConfirmation();
    identity.auth.reauthenticate.mockRejectedValueOnce(
      new CodedError(CODES.IDENTITY_SIGN_IN_THROTTLED),
    );
    write(PASSWORD);

    await act(async () => {
      send();
      await settle();
    });

    expect(shownAlert().textContent).toMatch(/^Error: /);
    expect(shownAlert().textContent).not.toContain('la contraseña no es correcta');
    expect(field().getAttribute('aria-invalid')).toBeNull();
  });

  it('takes the error away while it tries again', async () => {
    const { identity } = await openConfirmation();
    identity.auth.reauthenticate.mockRejectedValueOnce(
      new CodedError(CODES.IDENTITY_CREDENTIALS_REJECTED),
    );
    write('una');
    await act(async () => {
      send();
      await settle();
    });
    identity.auth.reauthenticate.mockReturnValueOnce(new Promise(() => undefined));

    await act(async () => {
      send();
      await settle();
    });

    expect(screen.queryByText('la contraseña no es correcta.')).toBeNull();
    expect(field().getAttribute('aria-invalid')).toBeNull();
  });

  describe('«Cancelar»', () => {
    it('opened from c13 opened from Ajustes, goes two entries back, to Ajustes', async () => {
      const go = vi.spyOn(window.history, 'go').mockImplementation(() => undefined);
      const { fetch, identity } = await openConfirmation();
      write(PASSWORD);

      fireEvent.click(cancelButton());

      expect(go).toHaveBeenCalledExactlyOnceWith(-2);
      expect(fetch).not.toHaveBeenCalled();
      expect(identity.auth.reauthenticate).not.toHaveBeenCalled();
    });

    it('opened from c13 opened another way, puts Ajustes in place of c14 in the history', async () => {
      const go = vi.spyOn(window.history, 'go').mockImplementation(() => undefined);
      const { fetch } = await openConfirmation({ state: confirmationState(false) });
      const length = window.history.length;

      fireEvent.click(cancelButton());

      await screen.findByText('Settings screen');
      expect(window.location.pathname).toBe('/settings');
      expect(window.history.length).toBe(length);
      expect(go).not.toHaveBeenCalled();
      expect(fetch).not.toHaveBeenCalled();
    });

    // From the native review of T13.3: leaving while the deletion goes on would let the person
    // think it was cancelled, and the account would be deleted all the same.
    it('stays inactive while it deletes, and leaves nothing', async () => {
      const go = vi.spyOn(window.history, 'go').mockImplementation(() => undefined);
      await openConfirmation({ answer: () => new Promise(() => undefined) });
      write(PASSWORD);
      await act(async () => {
        send();
        await settle();
      });

      fireEvent.click(cancelButton());

      expect(cancelButton().getAttribute('aria-disabled')).toBe('true');
      expect(cancelButton().hasAttribute('disabled')).toBe(false);
      expect(go).not.toHaveBeenCalled();
      expect(window.location.pathname).toBe('/settings/delete-account/confirm');
    });
  });
});
