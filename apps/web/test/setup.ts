import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Testing Library only cleans up on its own when the test runner exposes global functions.
afterEach(cleanup);

// jsdom 31 has `<dialog>` but neither `showModal()` nor `close()`. These stand-ins only do what a
// test can see in jsdom: they set or take away `open`, and `close()` fires `close`, as a browser
// does. What a modal dialog does besides, such as the top layer, the inert page, Escape and the
// focus that comes back, is tested in Chromium (`e2e/stories/computed-styles.spec.ts`). If jsdom
// ever brings its own, these step aside.
const dialog = HTMLDialogElement.prototype;
if (!Object.hasOwn(dialog, 'showModal')) {
  Object.defineProperties(dialog, {
    showModal: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.setAttribute('open', '');
      },
    },
    close: {
      configurable: true,
      value(this: HTMLDialogElement) {
        if (!this.open) return;
        this.removeAttribute('open');
        this.dispatchEvent(new Event('close'));
      },
    },
  });
}

// jsdom has no layout, so it has no `ResizeObserver` either: nothing on its page ever changes size.
if (!('ResizeObserver' in globalThis)) {
  Object.defineProperty(globalThis, 'ResizeObserver', {
    configurable: true,
    value: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  });
}
