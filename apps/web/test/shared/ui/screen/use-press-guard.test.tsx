import { act, cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ignoreHeldKey, usePressGuard } from '../../../../src/shared/ui/screen/use-press-guard';

// The second tap of a double one never acts on what the first has just put there (S8 of M5).

const acted = vi.fn<() => void>();

function Probe({ arrival }: { arrival?: string }) {
  const guard = usePressGuard(arrival);
  return (
    <>
      <button type="button" onClick={guard.start}>
        Change
      </button>
      <button
        type="button"
        onKeyDown={ignoreHeldKey}
        onClick={() => {
          if (guard.allows()) acted();
        }}
      >
        Act
      </button>
    </>
  );
}

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const wait = (ms: number) => {
  act(() => void vi.advanceTimersByTime(ms));
};

beforeEach(() => {
  vi.useFakeTimers();
  acted.mockClear();
  render(<Probe />);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('usePressGuard', () => {
  it('lets every press through while nothing has changed', () => {
    press('Act');
    expect(acted).toHaveBeenCalledOnce();
  });

  it('ignores a press in the 500 ms after a change, and not later', () => {
    press('Change');
    wait(499);
    press('Act');
    expect(acted).not.toHaveBeenCalled();
    wait(500);
    press('Act');
    expect(acted).toHaveBeenCalledOnce();
  });

  it('starts on its own each time that the person arrives somewhere', () => {
    cleanup();
    const { rerender } = render(<Probe arrival="steps" />);
    wait(500);
    rerender(<Probe arrival="end" />);
    press('Act');
    expect(acted).not.toHaveBeenCalled();
    wait(500);
    press('Act');
    expect(acted).toHaveBeenCalledOnce();
  });

  it('counts again from each press that it ignores', () => {
    press('Change');
    wait(300);
    press('Act');
    wait(300);
    press('Act');
    expect(acted).not.toHaveBeenCalled();
  });

  it('counts from the end of the scroll, when the page is still moving', () => {
    press('Change');
    wait(400);
    fireEvent.scroll(window);
    wait(400);
    press('Act');
    expect(acted).not.toHaveBeenCalled();
  });

  it('never ignores a press for more than 2 s', () => {
    press('Change');
    for (let times = 0; times < 5; times += 1) {
      wait(400);
      press('Act');
    }
    expect(acted).toHaveBeenCalledOnce();
  });

  it('does not start with a scroll alone', () => {
    fireEvent.scroll(window);
    press('Act');
    expect(acted).toHaveBeenCalledOnce();
  });
});

describe('ignoreHeldKey', () => {
  it.each([
    ['Enter', true, true],
    ['Enter', false, false],
    ['Tab', true, false],
  ])('with %s, held %s, stops it: %s', (key, repeat, stopped) => {
    const button = screen.getByRole('button', { name: 'Act' });
    const event = createEvent.keyDown(button, { key, repeat });
    fireEvent(button, event);
    expect(event.defaultPrevented).toBe(stopped);
  });
});
