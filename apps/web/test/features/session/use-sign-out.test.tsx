import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { emptyDraft } from '../../../src/features/recipes/recipe-draft';
import { copyOf, keepCopy } from '../../../src/features/cooking/cook-copy';
import {
  forgetAllUnsaved,
  keepUnsaved,
  unsavedRecipes,
} from '../../../src/features/recipes/unsaved-recipes';
import { useSignOut } from '../../../src/features/session/use-sign-out';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession } from '../../../src/shared/session/session';
import { SessionProvider } from '../../../src/shared/session/session-provider';
import { FAKE_UID, fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

/** The hook on a page at `/settings`, signed in, with the location in memory. */
async function signOutHook(
  reportError?: ReportHandledError,
  options?: Parameters<typeof useSignOut>[1],
) {
  const identity = fakeIdentity();
  const session = createSession(() => Promise.resolve(identity.auth));
  const location = memoryLocation({ path: '/settings', record: true });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <SessionProvider session={session}>
      <Router hook={location.hook}>{children}</Router>
    </SessionProvider>
  );
  const hook = renderHook(() => useSignOut(reportError, options), { wrapper });
  await act(settle);
  act(() => {
    identity.emit(fakeUser());
  });
  return { identity, location, hook };
}

// What c7, Ajustes and c15 share: sign out on this device, then c1 (D-AUTHEXTRA). Their screens test
// what the person sees; these, what no button can show.
describe('useSignOut', () => {
  it('signs out once when it is asked twice before the page renders again', async () => {
    const { identity, location, hook } = await signOutHook();

    await act(async () => {
      hook.result.current.signOut({ href: '/sign-in' });
      hook.result.current.signOut({ href: '/sign-in' });
      await settle();
    });

    expect(identity.auth.signOut).toHaveBeenCalledOnce();
    expect(location.history).toEqual(['/sign-in']);
  });

  // D-FORMRECOVERY: whoever uses the device next finds nothing of what the person was writing. When
  // the session expired, it is what they come back for.
  it.each([
    ['throws away', undefined, 0],
    ['keeps, for whoever is coming back,', { comingBack: true }, 1],
  ] as const)('%s the recipes that were not saved', async (_, options, left) => {
    keepUnsaved(FAKE_UID, { key: 'a', recipeId: null, draft: emptyDraft() });
    const { hook } = await signOutHook(undefined, options);
    keepCopy({ id: 'r', account: FAKE_UID, title: 'Tarta', steps: ['Bate.'] });
    expect(unsavedRecipes(FAKE_UID)).toHaveLength(1);

    await act(async () => {
      hook.result.current.signOut({ href: '/sign-in' });
      await settle();
    });

    expect(unsavedRecipes(FAKE_UID)).toHaveLength(left);
    // ADR-0020 § 4, whoever comes back.
    expect(copyOf('r', FAKE_UID)).toBeUndefined();
    forgetAllUnsaved(FAKE_UID);
  });

  // A build without Sentry has no reporter: the failure still shows.
  it('says that it failed without a reporter, as in a build without Sentry', async () => {
    const { identity, hook } = await signOutHook();
    identity.auth.signOut.mockRejectedValueOnce(new CodedError(CODES.IDENTITY_SIGN_OUT_FAILED));

    await act(async () => {
      hook.result.current.signOut({ href: '/sign-in' });
      await settle();
    });

    expect(hook.result.current).toMatchObject({ leaving: false, failed: true });
  });

  // The screen says that it failed, and the person may try again: the second try signs out.
  it('signs out on a second try after a failure, and then goes on', async () => {
    const { identity, location, hook } = await signOutHook();
    identity.auth.signOut.mockRejectedValueOnce(new CodedError(CODES.IDENTITY_SIGN_OUT_FAILED));
    await act(async () => {
      hook.result.current.signOut({ href: '/sign-in' });
      await settle();
    });
    expect(hook.result.current).toMatchObject({ leaving: false, failed: true });

    await act(async () => {
      hook.result.current.signOut({ href: '/sign-in' });
      await settle();
    });

    expect(identity.auth.signOut).toHaveBeenCalledTimes(2);
    expect(location.history).toEqual(['/sign-in']);
  });

  it('changes no state of a screen that left before the failure, and still reports it', async () => {
    const reportError = vi.fn<ReportHandledError>();
    const { identity, location, hook } = await signOutHook(reportError);
    let fail: () => void = () => undefined;
    identity.auth.signOut.mockReturnValueOnce(
      new Promise<void>((_resolve, reject) => {
        fail = () => {
          reject(new CodedError(CODES.IDENTITY_SIGN_OUT_FAILED));
        };
      }),
    );
    act(() => {
      hook.result.current.signOut({ href: '/sign-in' });
    });

    hook.unmount();
    await act(async () => {
      fail();
      await settle();
    });

    expect(reportError).toHaveBeenCalledOnce();
    expect(location.history).toEqual(['/settings']);
  });
});
