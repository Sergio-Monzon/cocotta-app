import { act, render, screen } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import { FormattedMessage } from 'react-intl';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { Redirect, Route, Router, Switch } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { CodedError } from '../../../../src/shared/errors/coded-error';
import { CODES } from '../../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../../src/shared/i18n/app-intl-provider';
import {
  ScreenFocus,
  ScreenInPlace,
  ScreenTitle,
} from '../../../../src/shared/ui/screen/screen-focus';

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
      <Route path="/from-the-catalog">
        <ScreenTitle>
          <FormattedMessage id="sesion.iniciar.titulo" />
        </ScreenTitle>
      </Route>
      <Route path="/home">
        <ScreenTitle home>
          <FormattedMessage id="app.name" />
        </ScreenTitle>
      </Route>
      <Route path="/untitled">
        <ScreenTitle>{''}</ScreenTitle>
      </Route>
      <Route path="/blank">
        <ScreenTitle>{'  '}</ScreenTitle>
      </Route>
      <Route path="/part/:part">
        {({ part }) => (
          <ScreenTitle tabName={part === 'two' ? 'The second part' : undefined}>
            Two parts
          </ScreenTitle>
        )}
      </Route>
      <Route path="/in-place">
        <ScreenInPlace>
          <ScreenTitle>In place</ScreenTitle>
        </ScreenInPlace>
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
  screenOf?: (path: string) => string,
) {
  const location = memoryLocation({ path, record: true });
  render(
    wrap(
      <AppIntlProvider>
        <Router hook={location.hook}>
          <ScreenFocus screenOf={screenOf}>
            <Screens />
          </ScreenFocus>
        </Router>
      </AppIntlProvider>,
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
  document.title = 'Before the app';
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

  // As a step of a recipe, whose title is its number (ACC-4).
  it('says after the title the text that describes it', () => {
    render(
      <AppIntlProvider>
        <ScreenFocus>
          <ScreenTitle look="label" describedBy="step">
            Step 1
          </ScreenTitle>
          <p id="step">Stir.</p>
        </ScreenFocus>
      </AppIntlProvider>,
    );

    expect(title('Step 1').getAttribute('aria-describedby')).toBe('step');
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

  // The tabs of a profile have an address each, and are one screen.
  it('leave the focus and the scroll alone between two addresses of the same screen', () => {
    const sameScreen = (path: string) => (path === '/part/two' ? '/part/one' : path);
    const location = renderScreens('/part/one', (screens) => screens, sameScreen);

    act(() => {
      location.navigate('/part/two');
    });

    expect(title('Two parts')).toBeDefined();
    expect(document.activeElement).toBe(document.body);
    expect(scrolled).not.toHaveBeenCalled();

    act(() => {
      location.navigate('/second');
    });
    expect(document.activeElement).toBe(title('Second screen'));
  });

  // The title takes the focus from the code, but it is not a control: the tab key skips it. Without
  // the attribute, a heading could not take the focus at all.
  // c15 takes the place of the content without a change of address (G2 § 15), and may be the first
  // title of the load: nothing that the person did brought it, so its title takes the focus anyway.
  it('give the focus to the title of a screen in place, also on the first load', () => {
    renderScreens('/in-place');

    expect(document.activeElement).toBe(title('In place'));
    expect(scrolled).toHaveBeenCalledWith(0, 0);
  });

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

// WCAG 2.4.2 and D-T10TEXTS: the tab of the browser names the screen that is open, with the text of
// its title, as «{pantalla} · Cocotta» (`app.titulo_pestana`). The home page keeps «Cocotta».
describe('ScreenTitle, in the tab of the browser', () => {
  it('names the tab after the title of the first screen', () => {
    renderScreens('/');

    expect(document.title).toBe('First screen · Cocotta');
  });

  it('names it after the title of each new screen', () => {
    const location = renderScreens('/');

    act(() => {
      location.navigate('/second');
    });

    expect(document.title).toBe('Second screen · Cocotta');
  });

  it('takes the text of a title that comes from the catalog', () => {
    renderScreens('/from-the-catalog');

    expect(document.title).toBe('Iniciar sesión · Cocotta');
  });

  // A title whose text has not arrived yet, or that has none, would name the tab « · Cocotta» or
  // «undefined · Cocotta» for a moment (review of T10.6a): the tab keeps the name that it had.
  it.each(['/untitled', '/blank'])(
    'leaves the tab alone while the title at %s has no text',
    (path) => {
      const location = renderScreens('/second');

      act(() => {
        location.navigate(path);
      });

      expect(document.title).toBe('Second screen · Cocotta');
    },
  );

  it('takes another name for a part of the screen, and goes back to the title without it', () => {
    const location = renderScreens('/part/two');
    expect(document.title).toBe('The second part · Cocotta');

    act(() => {
      location.navigate('/part/one');
    });
    expect(document.title).toBe('Two parts · Cocotta');
  });

  it('keeps the name of the app alone on the home page', () => {
    const location = renderScreens('/second');

    act(() => {
      location.navigate('/home');
    });

    expect(document.title).toBe('Cocotta');
  });
});
