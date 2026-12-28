import { afterEach, describe, expect, it, vi } from 'vitest';

import { keepSignedInMark, mayBeSignedIn } from '../../../src/shared/session/signed-in-mark';

describe('the mark of a session on this device', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('is there from the sign-in to the sign-out, and says nothing of the person', () => {
    expect(mayBeSignedIn()).toBe(false);

    keepSignedInMark(true);
    expect(mayBeSignedIn()).toBe(true);
    expect(window.localStorage).toHaveLength(1);
    expect(window.localStorage.getItem('cocotta.session')).toBe('1');

    keepSignedInMark(false);
    expect(mayBeSignedIn()).toBe(false);
    expect(window.localStorage).toHaveLength(0);
  });

  // Without it nobody knows, so the page waits as if someone could be signed in.
  it('takes a storage that throws as a maybe', () => {
    const refuse = () => {
      throw new DOMException('', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(refuse);

    expect(mayBeSignedIn()).toBe(true);
    expect(() => {
      keepSignedInMark(true);
      keepSignedInMark(false);
    }).not.toThrow();
  });
});
