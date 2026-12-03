import { act, render, screen } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { Redirect, Route, Router, Switch } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { CodedError } from '../../../../src/shared/errors/coded-error';
import { CODES } from '../../../../src/shared/errors/codes';
import { ScreenFocus, ScreenTitle } from '../../../../src/shared/ui/screen/screen-focus';

// Two screens made only for these tests, each with its title and something before it that can take
// the focus, and the way to the first one from any other address, as the app does (ADR-0012).
function Screens() {
  return (
    <Switch>
      <Route path="/">
        <button type="button">Before the first title</button>
        <ScreenTitle>First screen</ScreenTitle>
      </Route>
      <Route path="/second">
        <ScreenTitle>Second screen</ScreenTitle>
      </Route>
      <Route>
        <Redirect to="/" replace />
      </Route>
    </Switch>
  );
}

/** Renders the two screens at `path`, with the location in memory, and returns that location. */
function renderScreens(
  path: string,
  wrap: (screens: ReactNode) => ReactNode = (screens) => screens,
) {
  const location = memoryLocation({ path, record: true });
  render(
    wrap(
      <Router hook={location.hook}>
        <ScreenFocus>
          <Screens />
        </ScreenFocus>
      </Router>,
    ),
  );
  return location;
}

function title(name: string) {
  return screen.getByRole('heading', { level: 1, name });
}

// jsdom has no `scrollTo`, which a browser has on every window. This one records the calls.
let scrolled: Mock<(x: number, y: number) => void>;

beforeEach(() => {
  scrolled = vi.fn();
  vi.stubGlobal('scrollTo', scrolled);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// G2 § 15 and ADR-0012: after a change of screen, the page goes back to the top and the focus goes to
// the title of the new screen, so that a screen reader starts there. The first load leaves both alone.
describe('ScreenFocus and ScreenTitle', () => {
  it('leave the focus and the scroll alone on the first load', () => {
    renderScreens('/');

    expect(title('First screen')).toBeDefined();
    expect(document.activeElement).toBe(document.body);
    expect(scrolled).not.toHaveBeenCalled();
  });

  it('take the page to the top and the focus to the title of the new screen', () => {
    const location = renderScreens('/');
    screen.getByRole('button').focus();

    act(() => {
      location.navigate('/second');
    });

    expect(document.activeElement).toBe(title('Second screen'));
    expect(scrolled).toHaveBeenCalledWith(0, 0);
  });

  it('do the same when the person goes back to the first screen', () => {
    const location = renderScreens('/');
    act(() => {
      location.navigate('/second');
    });

    act(() => {
      location.navigate('/');
    });

    expect(document.activeElement).toBe(title('First screen'));
    expect(scrolled).toHaveBeenCalledTimes(2);
  });

  // An address that the app does not know ends at the first screen, and that is still the first load.
  it('leave the focus alone when the first load is redirected', () => {
    const location = renderScreens('/nowhere');

    expect(title('First screen')).toBeDefined();
    expect(location.history).toEqual(['/']);
    expect(document.activeElement).toBe(document.body);
    expect(scrolled).not.toHaveBeenCalled();
  });

  // `main.tsx` renders the app in `StrictMode`, which runs every effect twice while developing.
  it('leave the focus alone on the first load, also in StrictMode', () => {
    renderScreens('/', (screens) => <StrictMode>{screens}</StrictMode>);

    expect(document.activeElement).toBe(document.body);
    expect(scrolled).not.toHaveBeenCalled();
  });

  it('move the focus once the screen changes, also in StrictMode', () => {
    const location = renderScreens('/', (screens) => <StrictMode>{screens}</StrictMode>);

    act(() => {
      location.navigate('/second');
    });

    expect(document.activeElement).toBe(title('Second screen'));
  });

  // The title takes the focus from the code, but it is not a control: the tab key skips it. Without
  // the attribute, a heading could not take the focus at all.
  it('keep the title out of the order of the tab key', () => {
    renderScreens('/');

    expect(title('First screen').getAttribute('tabindex')).toBe('-1');
  });

  // A title outside `ScreenFocus` could never know that the screen changed, so it would never take
  // the focus. That is a bug of the page, and it says so with its code (ADR-0006).
  it('refuse a title outside ScreenFocus', () => {
    const alone = <ScreenTitle>Alone</ScreenTitle>;

    expect(() => render(alone)).toThrow(CodedError);
    expect(() => render(alone)).toThrow(CODES.SCREEN_FOCUS_MISSING);
  });
});
