import { act, fireEvent, render, screen } from '@testing-library/react';
import { useEffect, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Redirect, Route, Router, Switch } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import {
  ExpiredSessionGate,
  GuestRoute,
  RequireSession,
  UnverifiedEmailGate,
} from '../../src/app/route-guard';
import { createSession, type IdentityUser } from '../../src/shared/session/session';
import { SessionProvider } from '../../src/shared/session/session-provider';
import { fakeIdentity, fakeUser, settle } from '../shared/session/fake-identity';

/** A screen of a route of whoever has no session, which holds its route while the test says so. */
function GuestProbe({ screen: label, hold }: { screen: string; hold: (held: boolean) => void }) {
  return (
    <>
      <p>{label}</p>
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

/** Called each time the home page of these tests mounts, even if it is replaced right after. */
const homeMounted = vi.fn();

/** The public home page, which tells `homeMounted` that it reached the page. */
function HomePage() {
  useEffect(() => {
    homeMounted();
  }, []);
  return <p>Home page</p>;
}

/**
 * Routes made only for these tests: a page that needs a session, the screen of c7 (which an
 * account without its email verified may see), the screens of c1 and c4, the home page, and an
 * address that the app does not know, which goes home, as in the app.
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
        <GuestRoute>{(hold) => <GuestProbe screen="Sign-in screen" hold={hold} />}</GuestRoute>
      </Route>
      <Route path="/sign-up">
        <GuestRoute>{(hold) => <GuestProbe screen="Sign-up screen" hold={hold} />}</GuestRoute>
      </Route>
      <Route path="/auth/action">
        <p>Email link page</p>
      </Route>
      <Route path="/">
        <HomePage />
      </Route>
      <Route>
        <Redirect to="/" replace />
      </Route>
    </Switch>
  );
}

/**
 * The same routes behind the two gates, as `app.tsx` has them: the gate of c15, whose screen is a
 * stand-in here (what c15 shows and does is tested with its feature), and inside it the gate of an
 * email not verified.
 */
function GatedRoutes() {
  return (
    <ExpiredSessionGate expired={<p>Expired screen</p>}>
      <UnverifiedEmailGate>
        <Routes />
      </UnverifiedEmailGate>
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

// ADR-0011 and ADR-0012: a page that needs a session shows nothing until the page knows it, and
// sends whoever has none to sign in. Where an account without its email verified goes (D-PASSWORD)
// is the gate's, below, which the app puts around every route.
describe('RequireSession', () => {
  // A tab that the phone froze sees the next person without ever seeing the sign-out of the first one.
  // What the first one had on the screen must not stay for the second.
  it('starts the screen again for another person, and not for a new token of the same one', async () => {
    const { tell } = await openAt(
      '/private',
      <RequireSession>
        <input aria-label="Draft" />
      </RequireSession>,
    );
    const ana = fakeUser({ uid: 'ana' });
    tell(ana);
    fireEvent.change(screen.getByLabelText('Draft'), { target: { value: 'of Ana' } });
    tell(ana);
    expect(screen.getByLabelText<HTMLInputElement>('Draft').value).toBe('of Ana');

    tell(fakeUser({ uid: 'berta' }));
    expect(screen.getByLabelText<HTMLInputElement>('Draft').value).toBe('');
  });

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

  // D-PASSWORD lives in one place, `UnverifiedEmailGate`, and not in each screen.
  it('leaves an account without its email verified to the gate of D-PASSWORD', async () => {
    const { location, tell } = await openAt('/private');

    tell(fakeUser({ emailVerified: false }));

    expect(shows('Private page')).toBe(true);
    expect(location.history).toEqual(['/private']);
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

// D-PASSWORD: an account without its email verified only sees c7. The gate sends it there from any
// address, the public home page and an address that the app does not know included, in place of
// that address, and the page it leaves never mounts. c1 keeps its own rule, and c15 still wins.
describe('UnverifiedEmailGate', () => {
  beforeEach(() => {
    homeMounted.mockClear();
  });

  it('sends an account without its email verified from the home page to c7', async () => {
    const { location, tell } = await openAt('/', <GatedRoutes />);

    tell(fakeUser({ emailVerified: false }));

    expect(location.history).toEqual(['/verify-email']);
    expect(shows('Verify page')).toBe(true);
    expect(shows('Home page')).toBe(false);
  });

  it('sends it to c7 from a page that needs a session, in place of the page', async () => {
    const { location, tell } = await openAt('/private', <GatedRoutes />);

    tell(fakeUser({ emailVerified: false }));

    expect(location.history).toEqual(['/verify-email']);
    expect(shows('Verify page')).toBe(true);
    expect(shows('Private page')).toBe(false);
  });

  it('keeps an account without its email verified on c7', async () => {
    const { location, tell } = await openAt('/verify-email', <GatedRoutes />);

    tell(fakeUser({ emailVerified: false }));

    expect(shows('Verify page')).toBe(true);
    expect(location.history).toEqual(['/verify-email']);
  });

  // As when «Cocotta» is pressed on c7: the home page must not show, not even for one paint.
  it('never mounts the home page once it knows that the email is not verified', async () => {
    const { location, tell } = await openAt('/verify-email', <GatedRoutes />);
    tell(fakeUser({ emailVerified: false }));

    act(() => {
      location.navigate('/');
    });

    expect(location.history).toEqual(['/verify-email', '/verify-email']);
    expect(shows('Verify page')).toBe(true);
    expect(homeMounted).not.toHaveBeenCalled();
  });

  it('sends it to c7 from an address that the app does not know, never through the home page', async () => {
    const { location, tell } = await openAt('/verify-email', <GatedRoutes />);
    tell(fakeUser({ emailVerified: false }));

    act(() => {
      location.navigate('/no/such/page');
    });

    expect(location.history).toEqual(['/verify-email', '/verify-email']);
    expect(shows('Verify page')).toBe(true);
    expect(homeMounted).not.toHaveBeenCalled();
  });

  it('sends the account to c7 once the person signs in on the home page', async () => {
    const { location, tell } = await openAt('/', <GatedRoutes />);
    tell(null);

    tell(fakeUser({ emailVerified: false }));

    expect(location.history).toEqual(['/verify-email']);
    expect(shows('Verify page')).toBe(true);
  });

  it('shows the public home page to whoever is signed out', async () => {
    const { location, tell } = await openAt('/', <GatedRoutes />);

    tell(null);

    expect(shows('Home page')).toBe(true);
    expect(location.history).toEqual(['/']);
  });

  it('shows the home page to an account with its email verified', async () => {
    const { location, tell } = await openAt('/', <GatedRoutes />);

    tell(fakeUser());

    expect(shows('Home page')).toBe(true);
    expect(location.history).toEqual(['/']);
  });

  // ADR-0011: the page does not wait for the SDK, and the home page is public.
  it('shows the home page while the page does not know the session', async () => {
    const { location } = await openAt('/', <GatedRoutes />);

    expect(shows('Home page')).toBe(true);
    expect(location.history).toEqual(['/']);
  });

  // c1 holds its route while it signs in, and sends the person on itself: to c7, without the email
  // verified. Whoever arrives at c1 already signed in goes home, as before, and from there to c7.
  it('leaves c1 on screen while it holds its route', async () => {
    const { location, tell } = await openAt('/sign-in', <GatedRoutes />);
    tell(null);
    act(() => {
      screen.getByRole('button', { name: 'hold' }).click();
    });

    tell(fakeUser({ emailVerified: false }));

    expect(shows('Sign-in screen')).toBe(true);
    expect(location.history).toEqual(['/sign-in']);
  });

  it('sends an account that arrives at c1 already signed in on to c7, never through the home page', async () => {
    const { location, tell } = await openAt('/sign-in', <GatedRoutes />);

    tell(fakeUser({ emailVerified: false }));

    expect(location.history).toEqual(['/verify-email']);
    expect(shows('Verify page')).toBe(true);
    expect(shows('Sign-in screen')).toBe(false);
    expect(homeMounted).not.toHaveBeenCalled();
  });

  // c4 creates the account and signs it in before asking the API for it, so its session arrives
  // with the address unverified, as c1's does: the gate leaves it there until the screen finishes.
  it('leaves c4 on screen while it holds its route', async () => {
    const { location, tell } = await openAt('/sign-up', <GatedRoutes />);
    tell(null);
    act(() => {
      screen.getByRole('button', { name: 'hold' }).click();
    });

    tell(fakeUser({ emailVerified: false }));

    expect(shows('Sign-up screen')).toBe(true);
    expect(shows('Verify page')).toBe(false);
    expect(location.history).toEqual(['/sign-up']);
  });

  it('sends an account that arrives at c4 already signed in on to c7, never through the home page', async () => {
    const { location, tell } = await openAt('/sign-up', <GatedRoutes />);

    tell(fakeUser({ emailVerified: false }));

    expect(location.history).toEqual(['/verify-email']);
    expect(shows('Verify page')).toBe(true);
    expect(shows('Sign-up screen')).toBe(false);
    expect(homeMounted).not.toHaveBeenCalled();
  });

  // G2 § 15, c9: the link of an email opens in the browser where the account may be signed in and
  // still unverified. c9 needs no session, and must reach the person before c7 does.
  it('leaves c9 to an account without its email verified', async () => {
    const { location, tell } = await openAt('/auth/action', <GatedRoutes />);

    tell(fakeUser({ emailVerified: false }));

    expect(shows('Email link page')).toBe(true);
    expect(shows('Verify page')).toBe(false);
    expect(location.history).toEqual(['/auth/action']);
  });

  it('leaves every address to c15 once the API refuses the session', async () => {
    const { location, tell, refuse } = await openAt('/verify-email', <GatedRoutes />);
    const person = fakeUser({ emailVerified: false });
    tell(person);
    refuse(person);

    act(() => {
      location.navigate('/');
    });

    expect(shows('Expired screen')).toBe(true);
    expect(location.history).toEqual(['/verify-email', '/']);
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

  // c9 uses no session: the link of an email works whatever the API thinks of the one open here.
  it('never covers c9', async () => {
    const { location, tell, refuse } = await openAt('/auth/action', <GatedRoutes />);
    const person = fakeUser({ emailVerified: false });
    tell(person);

    refuse(person);

    expect(shows('Email link page')).toBe(true);
    expect(shows('Expired screen')).toBe(false);
    expect(location.history).toEqual(['/auth/action']);
  });
});
