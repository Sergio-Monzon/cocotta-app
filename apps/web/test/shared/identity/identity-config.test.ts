import { describe, expect, it } from 'vitest';

import { readIdentityConfig } from '../../../src/shared/identity/identity-config';

// Public by design: a web key only names its Firebase project (ADR-0011). These are made up.
const ENV = {
  VITE_FIREBASE_API_KEY: 'web-key-for-the-tests',
  VITE_FIREBASE_PROJECT_ID: 'cocotta-test',
};

// Each refusal is tested through `buildDefines`, which is where a wrong value stops the build
// (`test/app/build-defines.test.ts`). Here, what the page reads once the build has passed.
describe('readIdentityConfig', () => {
  it('reads the web key and the project, with no emulator when the build names none', () => {
    expect(readIdentityConfig({ ...ENV, VITE_FIREBASE_AUTH_EMULATOR_HOST: '' })).toEqual({
      apiKey: 'web-key-for-the-tests',
      projectId: 'cocotta-test',
      emulatorHost: undefined,
    });
  });

  it('is frozen, so that nothing can point the page at another project while it runs', () => {
    expect(Object.isFrozen(readIdentityConfig(ENV))).toBe(true);
  });

  it.each([
    ['an address', '127.0.0.1:9099'],
    ['the name of a host', 'firebase-auth:9099'],
    ['an IPv6 address', '[::1]:9099'],
  ])('reads the host of the emulator for a demo- project, as %s', (_name, host) => {
    expect(
      readIdentityConfig({
        ...ENV,
        VITE_FIREBASE_PROJECT_ID: 'demo-cocotta',
        VITE_FIREBASE_AUTH_EMULATOR_HOST: host,
      }).emulatorHost,
    ).toBe(host);
  });

  it('reads the host of the emulator without the spaces around it', () => {
    expect(
      readIdentityConfig({
        ...ENV,
        VITE_FIREBASE_PROJECT_ID: 'demo-cocotta',
        VITE_FIREBASE_AUTH_EMULATOR_HOST: ' 127.0.0.1:9099 ',
      }).emulatorHost,
    ).toBe('127.0.0.1:9099');
  });
});
