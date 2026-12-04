import { render } from '@testing-library/react';
import { StrictMode, type RefObject } from 'react';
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
});
