import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { pageLoaded } from '../../../src/shared/page/page-loaded';

function readyState(state: DocumentReadyState) {
  vi.spyOn(document, 'readyState', 'get').mockReturnValue(state);
}

/** Tells whoever watches the files of the page that one has arrived. */
let fileArrives: () => void;
const disconnect = vi.fn();

describe('pageLoaded', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    fileArrives = () => undefined;
    vi.stubGlobal(
      'PerformanceObserver',
      class {
        constructor(listener: () => void) {
          fileArrives = listener;
        }
        observe = vi.fn();
        disconnect = disconnect;
      },
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    disconnect.mockClear();
    delete window.cocottaEarlyLists;
  });

  /** Whether it has resolved. */
  function follow() {
    const done = vi.fn();
    void pageLoaded().then(done);
    return done;
  }

  it('waits for nothing once the page has loaded', async () => {
    readyState('complete');
    const done = follow();

    await vi.advanceTimersByTimeAsync(0);

    expect(done).toHaveBeenCalledOnce();
  });

  it.each(['loading', 'interactive'] as const)('waits for a page that is %s', async (state) => {
    readyState(state);
    const done = follow();
    await vi.advanceTimersByTimeAsync(2999);
    expect(done).not.toHaveBeenCalled();

    window.dispatchEvent(new Event('load'));
    await vi.advanceTimersByTimeAsync(0);

    expect(done).toHaveBeenCalledOnce();
  });

  it('waits for the lists of the home page, and for their photos until no more arrive', async () => {
    readyState('complete');
    let arrive: (value?: unknown) => void = () => undefined;
    window.cocottaEarlyLists = new Promise((resolve) => {
      arrive = resolve;
    });
    const done = follow();
    await vi.advanceTimersByTimeAsync(1000);
    expect(done).not.toHaveBeenCalled();

    arrive();
    await vi.advanceTimersByTimeAsync(400);
    fileArrives();
    await vi.advanceTimersByTimeAsync(499);
    expect(done).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(done).toHaveBeenCalledOnce();
    expect(disconnect).toHaveBeenCalledOnce();
  });

  // The API can be asleep, and the session and Sentry have to arrive one day.
  it('gives up after three seconds', async () => {
    readyState('interactive');
    const done = follow();

    await vi.advanceTimersByTimeAsync(3000);

    expect(done).toHaveBeenCalledOnce();
  });

  // Whoever goes to sign in at once needs the SDK there. A screen reader may only send the click.
  it.each(['pointerdown', 'keydown', 'click'])(
    'does not wait any longer after a %s',
    async (type) => {
      readyState('interactive');
      const done = follow();

      document.body.dispatchEvent(new Event(type, { bubbles: true }));
      await vi.advanceTimersByTimeAsync(0);

      expect(done).toHaveBeenCalledOnce();
    },
  );
});
