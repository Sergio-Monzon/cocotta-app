import { act, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { Route, Router, Switch } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { ExpiredSessionGate, GuestRoute, RequireSession } from '../../src/app/route-guard';
import { createSession, type IdentityUser } from '../../src/shared/session/session';
import { SessionProvider } from '../../src/shared/session/session-provider';
import { fakeIdentity, fakeUser, settle } from '../shared/session/fake-identity';

/** A screen of the sign-in route, which holds the route while the test says so. */
function SignInProbe({ hold }: { hold: (held: boolean) => void }) {
  return (
    <>
      <p>Sign-in screen</p>
      <button
        type="button"
        onClick={() => {
          hold(true);
        }}
      >
        hold
      </button>
      <button
        type="button"
        onClick={() => {
          hold(false);
        }}
      >
        release
      </button>
    </>
  );
}

/**
 * Routes made only for these tests: a page that needs a session, the screen of c7 (which an
 * account without its email verified may see), the sign-in screen and the home page.
 */
function Routes() {
  return (
    <Switch>
      <Route path="/private">
        <RequireSession>
          <p>Private page</p>
        </RequireSession>
      </Route>
      <Route path="/verify-email">
        <RequireSession>
          <p>Verify page</p>
        </RequireSession>
      </Route>
      <Route path="/sign-in">
        <GuestRoute>{(hold) => <SignInProbe hold={hold} />}</GuestRoute>
      </Route>
      <Route path="/">
        <p>Home page</p>
      </Route>
    </Switch>
  );
}

/**
 * The same routes behind the gate of c15, whose screen is a stand-in here: what c15 shows and does
 * is tested with its feature.
 */
function GatedRoutes() {
  return (
    <ExpiredSessionGate expired={<p>Expired screen</p>}>
      <Routes />
    </ExpiredSessionGate>
  );
}

/** Opens the test routes at `path`, with a session that the test drives through its identity. */
async function openAt(path: string, routes: ReactNode = <Routes />) {
  const identity = fakeIdentity();
  const session = createSession(() => Promise.resolve(identity.auth));
  const location = memoryLocation({ path, record: true });
  render(
    <SessionProvider session={session}>
      <Router hook={location.hook}>{routes}</Router>
    </SessionProvider>,
  );
  await act(settle);
  return {
    location,
    tell: (user: Parameters<typeof identity.emit>[0]) => {
      act(() => {
        identity.emit(user);
      });
    },
    /** The API answers 401 to a request that `user` signed, as the API client tells the session. */
    refuse: (user: IdentityUser) => {
      act(() => {
        session.expire(user);
      });
    },
  };
}

function shows(text: string): boolean {
  return screen.queryByText(text) !== null;
}

// ADR-0011 and ADR-0012: a page that needs a session shows nothing until the page knows it, sends
// whoever has none to sign in, and an account without its email verified only to c7 (D-PASSWORD).
describe('RequireSession', () => {
  it('shows nothing, and goes nowhere, while the page does not know the session', async () => {
    const { location } = await openAt('/private');

    expect(shows('Private page')).toBe(false);
    expect(shows('Sign-in screen')).toBe(false);
    expect(location.history).toEqual(['/private']);
  });

  it('sends whoever is signed out to sign in, in place of the page, with the way back', async () => {
    const { location, tell } = await openAt('/private');

    tell(null);

    expect(location.history).toEqual(['/sign-in?next=%2Fprivate']);
    expect(shows('Sign-in screen')).toBe(true);
    expect(shows('Private page')).toBe(false);
  });

  it('keeps the query of the page in the way back', async () => {
    const { location, tell } = await openAt('/private?section=cuenta');

    tell(null);

    expect(location.history).toEqual(['/sign-in?next=%2Fprivate%3Fsection%3Dcuenta']);
  });

  it('sends an account without its email verified to c7, in place of the page', async () => {
    const { location, tell } = await openAt('/private');

    tell(fakeUser({ emailVerified: false }));

    expect(location.history).toEqual(['/verify-email']);
    expect(shows('Verify page')).toBe(true);
    expect(shows('Private page')).toBe(false);
  });

  it('shows c7 to an account without its email verified', async () => {
    const { location, tell } = await openAt('/verify-email');

    tell(fakeUser({ emailVerified: false }));

    expect(shows('Verify page')).toBe(true);
    expect(location.history).toEqual(['/verify-email']);
  });

  it('shows the page to an account with its email verified', async () => {
    const { location, tell } = await openAt('/private');

    tell(fakeUser());

    expect(shows('Private page')).toBe(true);
    expect(location.history).toEqual(['/private']);
  });

  it('sends the person to sign in when the session ends on the page', async () => {
    const { location, tell } = await openAt('/private');
    tell(fakeUser());

    tell(null);

    expect(location.history).toEqual(['/sign-in?next=%2Fprivate']);
  });
});

// The sign-in screen is for whoever has no session: someone who arrives signed in goes home. The
// screen holds the route while it signs in, so that the session it opens does not send it away
// before it has asked the API for the account (`GET /me`).
describe('GuestRoute', () => {
  it('shows nothing, and goes nowhere, while the page does not know the session', async () => {
    const { location } = await openAt('/sign-in');

    expect(shows('Sign-in screen')).toBe(false);
    expect(location.history).toEqual(['/sign-in']);
  });

  it('shows the screen to whoever is signed out', async () => {
    const { tell } = await openAt('/sign-in');

    tell(null);

    expect(shows('Sign-in screen')).toBe(true);
  });

  it('sends whoever arrives signed in home, in place of the screen', async () => {
    const { location, tell } = await openAt('/sign-in');

    tell(fakeUser());

    expect(location.history).toEqual(['/']);
    expect(shows('Home page')).toBe(true);
    expect(shows('Sign-in screen')).toBe(false);
  });

  it('keeps the screen while it holds the route, also once someone is signed in', async () => {
    const { location, tell } = await openAt('/sign-in');
    tell(null);

    act(() => {
      screen.getByRole('button', { name: 'hold' }).click();
    });
    tell(fakeUser());

    expect(shows('Sign-in screen')).toBe(true);
    expect(location.history).toEqual(['/sign-in']);
  });

  it('sends the person home once the screen releases the route with a session', async () => {
    const { location, tell } = await openAt('/sign-in');
    tell(null);
    act(() => {
      screen.getByRole('button', { name: 'hold' }).click();
    });
    tell(fakeUser());

    act(() => {
      screen.getByRole('button', { name: 'release' }).click();
    });

    expect(location.history).toEqual(['/']);
  });
});

// G2 § 15, c15: when the API refuses the session of the person still signed in, the page shows c15
// in place of its content, without a change of address. Never on c1 while c1 holds its route: its
// `GET /me` may be refused with `ACCOUNT_NOT_FOUND` a moment before it signs out (ADR-0011).
describe('ExpiredSessionGate', () => {
  it('shows the content while the session is not refused', async () => {
    const { tell } = await openAt('/private', <GatedRoutes />);

    tell(fakeUser());

    expect(shows('Private page')).toBe(true);
    expect(shows('Expired screen')).toBe(false);
  });

  it('shows c15 in place of the content once the API refuses the session', async () => {
    const { location, tell, refuse } = await openAt('/private', <GatedRoutes />);
    const person = fakeUser();
    tell(person);

    refuse(person);

    expect(shows('Expired screen')).toBe(true);
    expect(shows('Private page')).toBe(false);
    expect(location.history).toEqual(['/private']);
  });

  it('keeps c15 on every screen while the session stays refused', async () => {
    const { location, tell, refuse } = await openAt('/private', <GatedRoutes />);
    const person = fakeUser();
    tell(person);
    refuse(person);

    act(() => {
      location.navigate('/');
    });

    expect(shows('Expired screen')).toBe(true);
    expect(shows('Home page')).toBe(false);
  });

  it('shows the content again once the person is signed out', async () => {
    const { tell, refuse } = await openAt('/', <GatedRoutes />);
    const person = fakeUser();
    tell(person);
    refuse(person);

    tell(null);

    expect(shows('Home page')).toBe(true);
    expect(shows('Expired screen')).toBe(false);
  });

  it('never covers c1 while it holds its route', async () => {
    const { location, tell, refuse } = await openAt('/sign-in', <GatedRoutes />);
    tell(null);
    act(() => {
      screen.getByRole('button', { name: 'hold' }).click();
    });
    const person = fakeUser();
    tell(person);

    refuse(person);

    expect(shows('Sign-in screen')).toBe(true);
    expect(shows('Expired screen')).toBe(false);
    expect(location.history).toEqual(['/sign-in']);
  });
});
