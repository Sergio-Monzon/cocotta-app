import { describe, expect, it } from 'vitest';

import {
  ACCOUNT_DELETED_STATE,
  arrivedAccountDeleted,
  arrivedSignedOut,
  returnPathFrom,
  SIGNED_OUT_STATE,
  signInHref,
  typedEmailFrom,
  typedEmailState,
} from '../../../src/features/sign-in/return-path';

/** The search of the sign-in screen, as wouter's `useSearch` gives it: without its `?`. */
function searchOf(href: string): string {
  return new URL(href, 'http://web.test').search.slice(1);
}

// ADR-0012: a screen that needs a session sends the person to sign in, and back afterwards (c15).
// The way back travels in the address, so anyone can write it: only a path of this app is taken,
// never another site, or the sign-in screen would become an open redirect.
describe('signInHref', () => {
  it('leads to the sign-in screen, with the path to come back to', () => {
    expect(signInHref('/settings')).toBe('/sign-in?next=%2Fsettings');
  });

  it('keeps the query and the fragment of that path', () => {
    const href = signInHref('/settings?section=cuenta#alias');

    expect(returnPathFrom(searchOf(href))).toBe('/settings?section=cuenta#alias');
  });

  it('leads to the sign-in screen alone from the home page, which is where it goes anyway', () => {
    expect(signInHref('/')).toBe('/sign-in');
  });
});

describe('returnPathFrom', () => {
  it.each(['/settings', '/verify-email', '/a/b/c', '/settings?section=cuenta', '/x#y'])(
    'takes %s, a path of the app',
    (path) => {
      expect(returnPathFrom(new URLSearchParams({ next: path }).toString())).toBe(path);
    },
  );

  it.each([
    // Browsers read both as another site with the same scheme.
    ['a second slash', '//evil.example/path'],
    ['a backslash', '/\\evil.example/path'],
    // The URL parser drops tabs and line breaks before it reads them, so these become `//evil`.
    ['a tab', '/\t/evil.example'],
    ['a line break', '/\n/evil.example'],
    ['a carriage return', '/\r/evil.example'],
    ['another control character', '/\u0000/evil.example'],
    ['a whole address', 'https://evil.example/settings'],
    ['an address of this site too', 'http://web.test/settings'],
    ['a scheme', 'javascript:alert(1)'],
    ['a relative path', 'settings'],
    ['an empty path', ''],
  ])('refuses %s', (_case, next) => {
    expect(returnPathFrom(new URLSearchParams({ next }).toString())).toBeUndefined();
  });

  it('refuses a path that arrives percent-encoded twice as two slashes', () => {
    // `%252F` decodes once to `%2F`, a character of the path and no slash: still a path of the app.
    expect(returnPathFrom('next=%2F%252F%252Fevil.example')).toBe('/%2F%2Fevil.example');
    expect(returnPathFrom('next=%2F%2Fevil.example')).toBeUndefined();
  });

  it('gives nothing without a way back', () => {
    expect(returnPathFrom('')).toBeUndefined();
    expect(returnPathFrom('other=%2Fsettings')).toBeUndefined();
  });
});

// G2 § 15, c1: «Info: has cerrado la sesión en este dispositivo.» after signing out (D-AUTHEXTRA).
// The signal travels in the state of the history, never in the address.
describe('arrivedSignedOut', () => {
  it('tells c1 that the person has just signed out on this device', () => {
    expect(arrivedSignedOut(SIGNED_OUT_STATE)).toBe(true);
    expect(arrivedSignedOut(structuredClone(SIGNED_OUT_STATE))).toBe(true);
  });

  it.each([null, undefined, {}, { cocotta: 'other' }, 'signed-out', 1, ACCOUNT_DELETED_STATE])(
    'says nothing for any other state of the history (%#)',
    (state) => {
      expect(arrivedSignedOut(state)).toBe(false);
    },
  );
});

// G2 § 15, c1: «Info: hemos borrado tu cuenta.» after deleting the account (D-DELETE). The signal
// travels in the state of the history, as the one of signing out, never in the address.
describe('arrivedAccountDeleted', () => {
  it('tells c1 that the account of the person has just been deleted', () => {
    expect(arrivedAccountDeleted(ACCOUNT_DELETED_STATE)).toBe(true);
    expect(arrivedAccountDeleted(structuredClone(ACCOUNT_DELETED_STATE))).toBe(true);
  });

  it.each([null, undefined, {}, { cocotta: 'other' }, 'account-deleted', 1, SIGNED_OUT_STATE])(
    'says nothing for any other state of the history (%#)',
    (state) => {
      expect(arrivedAccountDeleted(state)).toBe(false);
    },
  );
});

// G2 § 15, «Accesibilidad» (WCAG 3.3.7): «¿Olvidaste tu contraseña?» takes to c8 the email written
// on c1, in the state of the history and never in the address, which never carries anything about
// a person (ADR-0012).
describe('the email written on c1, for c8', () => {
  it('travels in the state of the history, also once the browser has copied it', () => {
    const state = typedEmailState('demo@example.com');

    expect(typedEmailFrom(state)).toBe('demo@example.com');
    expect(typedEmailFrom(structuredClone(state))).toBe('demo@example.com');
  });

  it('keeps what was written, as it was written', () => {
    expect(typedEmailFrom(typedEmailState('  Demo@Example.com'))).toBe('  Demo@Example.com');
  });

  it('carries nothing when nothing was written', () => {
    expect(typedEmailState('')).toBeNull();
  });

  it.each([
    null,
    undefined,
    SIGNED_OUT_STATE,
    {},
    { cocotta: 'typed-email' },
    { cocotta: 'typed-email', email: 42 },
    { cocotta: 'typed-email', email: '' },
    { cocotta: 'other', email: 'demo@example.com' },
    'demo@example.com',
  ])('gives nothing for any other state of the history (%#)', (state) => {
    expect(typedEmailFrom(state)).toBeUndefined();
  });
});
