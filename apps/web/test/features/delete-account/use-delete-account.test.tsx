import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Router } from 'wouter';

import { useDeleteAccount } from '../../../src/features/delete-account/use-delete-account';
import { ACCOUNT_DELETED_STATE } from '../../../src/features/sign-in/return-path';
import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession } from '../../../src/shared/session/session';
import { SessionProvider } from '../../../src/shared/session/session-provider';
import { fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

const PASSWORD = 'tomate azul lunes cuchara';
/** Where c14 will be: any address with a session, in the browser's own history. */
const SCREEN = '/settings/delete-account';

/** The API: each request gets this answer. */
function api(answer: () => Promise<Response>) {
  const fetch = vi.fn<(request: Request) => Promise<Response>>(answer);
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

const deleted = () => Promise.resolve(new Response(null, { status: 204 }));

/** The hook on the screen that will be c14, signed in, in the browser's own history. */
async function deleteHook(answer: () => Promise<Response> = deleted) {
  const fetch = api(answer);
  window.history.replaceState(null, '', SCREEN);
  const identity = fakeIdentity();
  const reportError = vi.fn<ReportHandledError>();
  const session = createSession(() => Promise.resolve(identity.auth), reportError);
  const client = createApiClient('http://api.test', session);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <SessionProvider session={session}>
      <Router>{children}</Router>
    </SessionProvider>
  );
  const hook = renderHook(() => useDeleteAccount(client, reportError), { wrapper });
  await act(settle);
  act(() => {
    identity.emit(fakeUser());
  });
  return { fetch, identity, session, reportError, hook };
}

// What c14 will do with «Borrar la cuenta» (G2 § 15; T13.3 draws it): one deletion at a time, and
// then c1 with «Info: hemos borrado tu cuenta.», signed out. The texts of each failure are those of
// `deleteAccount`; these tests are about what no screen can show yet.
describe('useDeleteAccount', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });

  it('opens c1 with the state of a deleted account, in place of the screen, once signed out', async () => {
    const { session, hook } = await deleteHook();
    const length = window.history.length;
    const replace = vi.spyOn(window.history, 'replaceState');

    await act(async () => {
      hook.result.current.deleteAccount(PASSWORD);
      await settle();
    });

    expect(window.location.pathname).toBe('/sign-in');
    expect(window.location.search).toBe('');
    expect(window.history.state).toEqual(ACCOUNT_DELETED_STATE);
    expect(window.history.length).toBe(length);
    expect(replace).toHaveBeenCalledOnce();
    expect(session.state()).toEqual({ status: 'signed-out' });
    replace.mockRestore();
  });

  it('opens c1 only after the page has signed out', async () => {
    const { identity, hook } = await deleteHook();
    const order: string[] = [];
    identity.auth.signOut.mockImplementationOnce(() => {
      order.push('sign out');
      return Promise.resolve();
    });
    const replace = vi.spyOn(window.history, 'replaceState').mockImplementation(() => {
      order.push('c1');
    });

    await act(async () => {
      hook.result.current.deleteAccount(PASSWORD);
      await settle();
    });

    expect(order).toEqual(['sign out', 'c1']);
    replace.mockRestore();
  });

  it('deletes once when it is asked twice before the page renders again', async () => {
    const { fetch, identity, hook } = await deleteHook();

    await act(async () => {
      hook.result.current.deleteAccount(PASSWORD);
      hook.result.current.deleteAccount(PASSWORD);
      await settle();
    });

    expect(identity.auth.reauthenticate).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('says that it is deleting while it does, and keeps no password in its state', async () => {
    const { identity, hook } = await deleteHook();
    let finish: () => void = () => undefined;
    identity.auth.reauthenticate.mockReturnValueOnce(
      new Promise((_resolve, reject) => {
        finish = () => {
          reject(new CodedError(CODES.IDENTITY_CREDENTIALS_REJECTED));
        };
      }),
    );

    act(() => {
      hook.result.current.deleteAccount(PASSWORD);
    });
    expect(hook.result.current).toMatchObject({ deleting: true });
    expect(JSON.stringify(hook.result.current)).not.toContain(PASSWORD);

    await act(async () => {
      finish();
      await settle();
    });
    expect(hook.result.current).toMatchObject({
      deleting: false,
      failure: { kind: 'field-error', errorId: 'cuenta.borrar.error.contrasena' },
    });
    expect(JSON.stringify(hook.result.current)).not.toContain(PASSWORD);
    expect(window.history.state).toBeNull();
  });

  it('lets the person try again after a failure', async () => {
    const { fetch, identity, hook } = await deleteHook();
    identity.auth.reauthenticate.mockRejectedValueOnce(
      new CodedError(CODES.IDENTITY_CREDENTIALS_REJECTED),
    );
    await act(async () => {
      hook.result.current.deleteAccount(PASSWORD);
      await settle();
    });

    await act(async () => {
      hook.result.current.deleteAccount(PASSWORD);
      await settle();
    });

    expect(identity.auth.reauthenticate).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenCalledOnce();
    expect(window.location.pathname).toBe('/sign-in');
  });

  it('changes no state of a screen that left before the failure', async () => {
    const { fetch, identity, hook } = await deleteHook();
    let fail: () => void = () => undefined;
    identity.auth.reauthenticate.mockReturnValueOnce(
      new Promise((_resolve, reject) => {
        fail = () => {
          reject(new CodedError(CODES.IDENTITY_NETWORK_FAILED));
        };
      }),
    );
    act(() => {
      hook.result.current.deleteAccount(PASSWORD);
    });

    hook.unmount();
    await act(async () => {
      fail();
      await settle();
    });

    expect(fetch).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe(SCREEN);
  });
});
