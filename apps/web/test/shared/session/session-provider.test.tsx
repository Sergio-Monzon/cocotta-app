import { act, render, screen } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession, type FollowedIdentity } from '../../../src/shared/session/session';
import { SessionProvider, useSession } from '../../../src/shared/session/session-provider';
import { fakeIdentity, fakeUser, settle } from './fake-identity';

/** Shows the state of the session as text, as a screen would read it. */
function Probe() {
  const state = useSession();
  return (
    <p>
      {state.status === 'signed-in' ? `signed-in ${String(state.emailVerified)}` : state.status}
    </p>
  );
}

function shown(): string | null {
  return screen.getByRole('paragraph').textContent;
}

function renderWith(load: () => Promise<FollowedIdentity>, reportError?: ReportHandledError) {
  const session = createSession(load, reportError);
  return render(
    <SessionProvider session={session}>
      <Probe />
    </SessionProvider>,
  );
}

/** Lets the effect start the session, and the loader answer. */
async function afterTheFirstPaint(): Promise<void> {
  await act(settle);
}

// ADR-0011: the SDK weighs about a third of the rest of the JavaScript, so the page never waits for
// it. It loads after the first render, and the header keeps the place of the session meanwhile.
describe('SessionProvider', () => {
  it('does not load the SDK while the page renders for the first time', () => {
    const load = vi.fn(() => new Promise<FollowedIdentity>(() => undefined));
    const callsWhileRendering: number[] = [];
    function Witness({ children }: { children: ReactNode }) {
      callsWhileRendering.push(load.mock.calls.length);
      return children;
    }

    render(
      <SessionProvider session={createSession(load)}>
        <Witness>
          <Probe />
        </Witness>
      </SessionProvider>,
    );

    expect(callsWhileRendering).toEqual([0]);
    expect(shown()).toBe('unknown');
  });

  it('loads the SDK once the page is on screen', () => {
    const load = vi.fn(() => new Promise<FollowedIdentity>(() => undefined));

    renderWith(load);

    expect(load).toHaveBeenCalledOnce();
  });

  it('goes from unknown to signed out or signed in, as the SDK says', async () => {
    const identity = fakeIdentity();
    renderWith(() => Promise.resolve(identity.auth));
    await afterTheFirstPaint();
    expect(shown()).toBe('unknown');

    act(() => {
      identity.emit(null);
    });
    expect(shown()).toBe('signed-out');

    act(() => {
      identity.emit(fakeUser());
    });
    expect(shown()).toBe('signed-in true');

    act(() => {
      identity.emit(null);
    });
    expect(shown()).toBe('signed-out');
  });

  // D-PASSWORD: an account without its email verified only sees the screen that asks for it.
  it('passes on whether the email of the person is verified', async () => {
    const identity = fakeIdentity();
    renderWith(() => Promise.resolve(identity.auth));
    await afterTheFirstPaint();

    act(() => {
      identity.emit(fakeUser({ emailVerified: false }));
    });

    expect(shown()).toBe('signed-in false');
  });

  it('is signed out, and reports nothing, when the SDK cannot load', async () => {
    const reportError = vi.fn<ReportHandledError>();

    renderWith(() => Promise.reject(new CodedError(CODES.IDENTITY_SDK_UNAVAILABLE)), reportError);
    await afterTheFirstPaint();

    expect(shown()).toBe('signed-out');
    expect(reportError).not.toHaveBeenCalled();
  });

  // React runs each effect twice in `StrictMode`, as `main.tsx` renders the app: still one report.
  it('is signed out, and reports once with its code alone, when the SDK fails to start', async () => {
    const reportError = vi.fn<ReportHandledError>();
    const session = createSession(
      () => Promise.reject(new CodedError(CODES.IDENTITY_SDK_START_FAILED)),
      reportError,
    );

    render(
      <StrictMode>
        <SessionProvider session={session}>
          <Probe />
        </SessionProvider>
      </StrictMode>,
    );
    await afterTheFirstPaint();

    expect(shown()).toBe('signed-out');
    expect(reportError).toHaveBeenCalledOnce();
    expect(reportError.mock.calls[0]?.[0].code).toBe(CODES.IDENTITY_SDK_START_FAILED);
    expect(reportError.mock.calls[0]?.[0].cause).toBeUndefined();
  });

  it('stops following the SDK when the page goes', async () => {
    const identity = fakeIdentity();
    const { unmount } = renderWith(() => Promise.resolve(identity.auth));
    await afterTheFirstPaint();

    unmount();

    expect(identity.unsubscribe).toHaveBeenCalledOnce();
  });
});

describe('useSession', () => {
  // Outside the provider, nothing would ever start the session, so the page would stay unknown.
  it('fails with its code outside a SessionProvider', () => {
    expect(() => render(<Probe />)).toThrow(CodedError);
    expect(() => render(<Probe />)).toThrow(CODES.SESSION_PROVIDER_MISSING);
  });
});
