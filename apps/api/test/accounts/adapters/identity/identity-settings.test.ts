import { describe, expect, it } from 'vitest';

import { readIdentitySettings } from '../../../../src/accounts/adapters/identity/identity-settings.js';

const DEMO_PROJECT = 'demo-cocotta';
const REAL_PROJECT = 'cocotta-tfm-2026';
const EMULATOR = 'firebase-auth:9099';

// With FIREBASE_AUTH_EMULATOR_HOST, the Admin SDK talks only to the emulator and accepts the unsigned
// tokens that it issues (ADR-0011). So the API refuses to start with it anywhere that could be real.
describe('readIdentitySettings', () => {
  describe('the project', () => {
    it.each([
      ['the demo project of the emulator', DEMO_PROJECT],
      ['a real project', REAL_PROJECT],
      ['the shortest ID that Google allows, 6 characters', 'abc-12'],
      ['the longest, 30 characters', `a${'b'.repeat(29)}`],
    ])('reads %s', (_name, projectId) => {
      expect(readIdentitySettings({ FIREBASE_PROJECT_ID: projectId })).toEqual({ projectId });
    });

    // The ID decides which tokens the API accepts: their audience must be this project.
    it.each([
      ['not set', undefined],
      ['empty', ''],
    ])('refuses to start when FIREBASE_PROJECT_ID is %s', (_name, value) => {
      expect(() => readIdentitySettings({ FIREBASE_PROJECT_ID: value })).toThrow(
        'FIREBASE_PROJECT_ID is not set',
      );
    });

    // Google's rule for project IDs: a lowercase letter first, then lowercase letters, digits and
    // hyphens, 6 to 30 in all. A project ID is not a secret, so the message repeats it.
    it.each([
      ['only spaces', '   '],
      ['a space at the start', ` ${DEMO_PROJECT}`],
      ['a line break at the end', `${DEMO_PROJECT}\n`],
      ['a capital letter', 'Demo-cocotta'],
      ['an underscore', 'demo_cocotta'],
      ['a digit first', '1demo-cocotta'],
      ['5 characters', 'demo-'],
      ['31 characters', `a${'b'.repeat(30)}`],
    ])('refuses %s, naming FIREBASE_PROJECT_ID and the value', (_name, value) => {
      expect(() => readIdentitySettings({ FIREBASE_PROJECT_ID: value })).toThrow(
        `FIREBASE_PROJECT_ID has an invalid value, "${value}"`,
      );
    });
  });

  describe('the emulator', () => {
    it.each([
      ['the name of its Compose service', EMULATOR],
      ['localhost', 'localhost:9099'],
      ['an IPv4 address', '127.0.0.1:9099'],
      ['an IPv6 address', '[::1]:9099'],
      ['the highest port', 'firebase-auth:65535'],
    ])('accepts %s with a demo- project, outside Cloud Run', (_name, host) => {
      expect(
        readIdentitySettings({
          FIREBASE_PROJECT_ID: DEMO_PROJECT,
          FIREBASE_AUTH_EMULATOR_HOST: host,
        }),
      ).toEqual({ projectId: DEMO_PROJECT });
    });

    // Cloud Run sets K_SERVICE in every service, and the API needs nothing else to run there.
    it('lets a real project run in Cloud Run without the emulator', () => {
      expect(
        readIdentitySettings({ FIREBASE_PROJECT_ID: REAL_PROJECT, K_SERVICE: 'cocotta-api' }),
      ).toEqual({
        projectId: REAL_PROJECT,
      });
    });

    it.each([
      ['a demo- project', DEMO_PROJECT],
      ['a real project', REAL_PROJECT],
    ])('refuses to start in Cloud Run with the emulator and %s', (_name, projectId) => {
      expect(() =>
        readIdentitySettings({
          FIREBASE_PROJECT_ID: projectId,
          FIREBASE_AUTH_EMULATOR_HOST: EMULATOR,
          K_SERVICE: 'cocotta-api',
        }),
      ).toThrow('FIREBASE_AUTH_EMULATOR_HOST is set, and K_SERVICE says that this is Cloud Run');
    });

    // Cloud Run never sets it empty, so an empty K_SERVICE is somebody's doing. Refusing costs nothing.
    it('takes an empty K_SERVICE as Cloud Run too', () => {
      expect(() =>
        readIdentitySettings({
          FIREBASE_PROJECT_ID: DEMO_PROJECT,
          FIREBASE_AUTH_EMULATOR_HOST: EMULATOR,
          K_SERVICE: '',
        }),
      ).toThrow('FIREBASE_AUTH_EMULATOR_HOST is set, and K_SERVICE says that this is Cloud Run');
    });

    // A demo- project has no real resources, so nothing real can be reached or accepted with it.
    it.each([
      ['a real project', REAL_PROJECT],
      ['a project that starts with "demo" but not "demo-"', 'demonstration'],
      ['a project with demo- in the middle', 'my-demo-project'],
    ])('refuses to start with the emulator and %s, naming both variables', (_name, projectId) => {
      expect(() =>
        readIdentitySettings({
          FIREBASE_PROJECT_ID: projectId,
          FIREBASE_AUTH_EMULATOR_HOST: EMULATOR,
        }),
      ).toThrow(
        `FIREBASE_AUTH_EMULATOR_HOST is set, and FIREBASE_PROJECT_ID, "${projectId}", does not start with demo-`,
      );
    });

    // The Admin SDK takes an empty value as unset, but nobody means to write one: it is a mistake,
    // and it is safer to say so than to guess. Also in Cloud Run, where it is refused first.
    it('refuses an empty FIREBASE_AUTH_EMULATOR_HOST', () => {
      expect(() =>
        readIdentitySettings({
          FIREBASE_PROJECT_ID: DEMO_PROJECT,
          FIREBASE_AUTH_EMULATOR_HOST: '',
        }),
      ).toThrow('FIREBASE_AUTH_EMULATOR_HOST is empty');
      expect(() =>
        readIdentitySettings({
          FIREBASE_PROJECT_ID: REAL_PROJECT,
          FIREBASE_AUTH_EMULATOR_HOST: '',
          K_SERVICE: 'cocotta-api',
        }),
      ).toThrow('FIREBASE_AUTH_EMULATOR_HOST is set, and K_SERVICE says that this is Cloud Run');
    });

    // The SDK writes `http://` and the path itself, so anything but host:port would build a URL that
    // reaches nothing, and the first sign-up would fail far from its cause.
    it.each([
      ['a scheme', 'http://firebase-auth:9099'],
      ['no port', 'firebase-auth'],
      ['an empty port', 'firebase-auth:'],
      ['no host', ':9099'],
      ['port 0', 'firebase-auth:0'],
      ['a port above 65535', 'firebase-auth:65536'],
      ['a port with a sign', 'firebase-auth:+9099'],
      ['a path', 'firebase-auth:9099/'],
      ['a user', 'user@firebase-auth:9099'],
      ['a space at the start', ` ${EMULATOR}`],
      ['a line break at the end', `${EMULATOR}\n`],
      ['an IPv6 address without a port', '[::1]'],
    ])('refuses %s, naming FIREBASE_AUTH_EMULATOR_HOST and the value', (_name, host) => {
      expect(() =>
        readIdentitySettings({
          FIREBASE_PROJECT_ID: DEMO_PROJECT,
          FIREBASE_AUTH_EMULATOR_HOST: host,
        }),
      ).toThrow(`FIREBASE_AUTH_EMULATOR_HOST has an invalid value, "${host}"`);
    });

    // The image of the API sets NODE_ENV to production, and Compose runs that same image with the
    // emulator (ADR-0011). So NODE_ENV says nothing about where the API runs, and it changes nothing.
    it('ignores NODE_ENV, both ways', () => {
      expect(
        readIdentitySettings({
          FIREBASE_PROJECT_ID: DEMO_PROJECT,
          FIREBASE_AUTH_EMULATOR_HOST: EMULATOR,
          NODE_ENV: 'production',
        }),
      ).toEqual({ projectId: DEMO_PROJECT });
      expect(() =>
        readIdentitySettings({
          FIREBASE_PROJECT_ID: REAL_PROJECT,
          FIREBASE_AUTH_EMULATOR_HOST: EMULATOR,
          NODE_ENV: 'development',
        }),
      ).toThrow('does not start with demo-');
    });
  });
});
