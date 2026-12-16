import { render } from '@testing-library/react';
import { lazy, StrictMode, Suspense, type ComponentType, type RefObject } from 'react';
import { describe, expect, it } from 'vitest';

import { useOnScreen } from '../../../../src/shared/ui/screen/use-on-screen';

/** A screen that hands out what `useOnScreen` says, to read after it renders. */
function Probe({ seen }: { seen: { ref?: RefObject<boolean> } }) {
  seen.ref = useOnScreen();
  return null;
}

// What a screen does after a wait, such as signing in, only goes on while the screen is on the page.
describe('useOnScreen', () => {
  it('is true while the screen is on the page, and false once it has left', () => {
    const seen: { ref?: RefObject<boolean> } = {};
    const { unmount } = render(<Probe seen={seen} />);

    expect(seen.ref?.current).toBe(true);

    unmount();
    expect(seen.ref?.current).toBe(false);
  });

  // `main.tsx` renders the app in `StrictMode`, which mounts every screen, takes it away and mounts
  // it again: the screen is still on the page.
  it('is true after the second mount of StrictMode', () => {
    const seen: { ref?: RefObject<boolean> } = {};
    render(
      <StrictMode>
        <Probe seen={seen} />
      </StrictMode>,
    );

    expect(seen.ref?.current).toBe(true);
  });

  // `app.tsx` loads each screen apart, inside one `Suspense`. Opening one that has not arrived yet,
  // as «Perfil» does while c1 waits for the API, makes React show the fallback and keep the screen
  // that was open mounted, but hidden: the person has left it, and it must not send them anywhere.
  it('is false while a screen that is still loading hides it, and true when it shows again', () => {
    const seen: { ref?: RefObject<boolean> } = {};
    // A screen that loads apart and never arrives, so React keeps showing the fallback.
    const Loading = lazy(() => new Promise<{ default: ComponentType }>(() => undefined));
    function Screens({ open }: { open: 'probe' | 'loading' }) {
      return (
        <Suspense fallback={null}>
          {open === 'probe' ? <Probe seen={seen} /> : <Loading />}
        </Suspense>
      );
    }
    const { rerender } = render(<Screens open="probe" />);
    const first = seen.ref;
    expect(first?.current).toBe(true);

    rerender(<Screens open="loading" />);
    expect(first?.current).toBe(false);

    // The same screen, kept all along, and not a new one: its ref is the same.
    rerender(<Screens open="probe" />);
    expect(seen.ref).toBe(first);
    expect(first?.current).toBe(true);
  });
});
