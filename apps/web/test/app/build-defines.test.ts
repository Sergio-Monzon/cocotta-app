import { describe, expect, it } from 'vitest';

import { buildContentSecurityPolicy, buildDefines } from '../../src/app/build-defines';

const API = { VITE_API_BASE_URL: 'https://api.cocotta.test' };

// Public by design: a web key only names its Firebase project (ADR-0011). These are made up.
const FIREBASE = {
  VITE_FIREBASE_API_KEY: 'web-key-for-the-tests',
  VITE_FIREBASE_PROJECT_ID: 'cocotta-test',
};

const PHOTOS = { VITE_PHOTO_STORAGE_URL: 'https://photos.cocotta.test' };

/** Everything that a build needs, with no emulator and without Sentry. */
const BUILD = { ...API, ...PHOTOS, ...FIREBASE };

// A complete and obviously fake Sentry configuration. A DSN only lets someone send events.
const SENTRY = {
  VITE_SENTRY_DSN: 'https://public@o1.ingest.de.sentry.io/3',
  VITE_SENTRY_ENVIRONMENT: 'test',
  VITE_SENTRY_RELEASE: 'cocotta-web@test',
  VITE_SENTRY_SAMPLE_RATE: '1',
};

/** What the build writes for each public setting of Firebase. */
function firebaseDefines(defines: Record<string, string>) {
  return {
    apiKey: defines['import.meta.env.VITE_FIREBASE_API_KEY'],
    projectId: defines['import.meta.env.VITE_FIREBASE_PROJECT_ID'],
    emulatorHost: defines['import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_HOST'],
  };
}

// What `vite.config.ts` writes into the code in place of `import.meta.env` (ADR-0006, ADR-0011).
describe('buildDefines', () => {
  it('writes the address of the API into the code', () => {
    expect(buildDefines('build', BUILD)['import.meta.env.VITE_API_BASE_URL']).toBe(
      '"https://api.cocotta.test"',
    );
  });

  it('refuses to build without the address of the API, which would call each visitor', () => {
    expect(() => buildDefines('build', FIREBASE)).toThrow(/VITE_API_BASE_URL is required/);
  });

  it('uses the API of Compose in development when the address is missing', () => {
    expect(buildDefines('serve', {})['import.meta.env.VITE_API_BASE_URL']).toBe(
      '"http://127.0.0.1:3000"',
    );
  });

  it.each([
    ['without a DSN', {}],
    ['with an empty DSN', { VITE_SENTRY_DSN: '' }],
    ['with a DSN made of spaces', { VITE_SENTRY_DSN: '   ' }],
  ])('writes an empty DSN %s, so that the build leaves Sentry out', (_name, sentry) => {
    expect(buildDefines('build', { ...BUILD, ...sentry })['import.meta.env.VITE_SENTRY_DSN']).toBe(
      '""',
    );
  });

  it('writes the DSN when the configuration of Sentry is complete', () => {
    expect(buildDefines('build', { ...BUILD, ...SENTRY })['import.meta.env.VITE_SENTRY_DSN']).toBe(
      JSON.stringify(SENTRY.VITE_SENTRY_DSN),
    );
  });

  it.each([
    ['the environment', 'VITE_SENTRY_ENVIRONMENT'],
    ['the release', 'VITE_SENTRY_RELEASE'],
    ['the sample rate', 'VITE_SENTRY_SAMPLE_RATE'],
  ])('refuses to build with a DSN but without %s', (_name, variable) => {
    expect(() => buildDefines('build', { ...BUILD, ...SENTRY, [variable]: '' })).toThrow(
      new RegExp(`${variable} is required`),
    );
  });

  it('checks Sentry in development too, so a wrong value shows before the build', () => {
    expect(() =>
      buildDefines('serve', { ...SENTRY, VITE_SENTRY_SAMPLE_RATE: 'all of them' }),
    ).toThrow(/VITE_SENTRY_SAMPLE_RATE/);
  });
});

// The public settings of Firebase Authentication (ADR-0011).
describe('buildDefines, with Firebase', () => {
  it('writes the web key and the project into the code, and no emulator', () => {
    expect(firebaseDefines(buildDefines('build', BUILD))).toEqual({
      apiKey: '"web-key-for-the-tests"',
      projectId: '"cocotta-test"',
      emulatorHost: '""',
    });
  });

  it.each([
    ['without it', {}],
    ['when it is empty', { VITE_FIREBASE_API_KEY: '' }],
  ])('refuses to build without the web key of Firebase, %s', (_name, key) => {
    expect(() =>
      buildDefines('build', { ...API, VITE_FIREBASE_PROJECT_ID: 'cocotta-test', ...key }),
    ).toThrow(/VITE_FIREBASE_API_KEY is required/);
  });

  it.each([
    ['without it', {}],
    ['when it is empty', { VITE_FIREBASE_PROJECT_ID: '' }],
  ])('refuses to build without the Firebase project, %s', (_name, project) => {
    expect(() =>
      buildDefines('build', { ...API, VITE_FIREBASE_API_KEY: 'web-key-for-the-tests', ...project }),
    ).toThrow(/VITE_FIREBASE_PROJECT_ID is required/);
  });

  it.each([
    ['with a colon, which the SDK refuses', 'web:key'],
    ['with a space', 'web key'],
    ['with quotes', '"web-key"'],
  ])('refuses a web key %s', (_name, key) => {
    expect(() => buildDefines('build', { ...BUILD, VITE_FIREBASE_API_KEY: key })).toThrow(
      /VITE_FIREBASE_API_KEY has an invalid value/,
    );
  });

  it.each([
    ['with capital letters', 'Cocotta-Test'],
    ['that starts with a digit', '1cocotta'],
    ['that is too short', 'coco'],
    ['that is too long', `cocotta-${'a'.repeat(23)}`],
  ])('refuses a project ID %s, which Google would not accept', (_name, project) => {
    expect(() => buildDefines('build', { ...BUILD, VITE_FIREBASE_PROJECT_ID: project })).toThrow(
      /VITE_FIREBASE_PROJECT_ID has an invalid value/,
    );
  });

  it('writes the host of the emulator for a demo- project', () => {
    const defines = buildDefines('build', {
      ...API,
      VITE_FIREBASE_API_KEY: 'emulator-accepts-any-key',
      VITE_FIREBASE_PROJECT_ID: 'demo-cocotta',
      VITE_FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
    });

    expect(firebaseDefines(defines)).toEqual({
      apiKey: '"emulator-accepts-any-key"',
      projectId: '"demo-cocotta"',
      emulatorHost: '"127.0.0.1:9099"',
    });
  });

  it('refuses to build with the emulator for a project that does not start with demo-', () => {
    expect(() =>
      buildDefines('build', { ...BUILD, VITE_FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099' }),
    ).toThrow(/VITE_FIREBASE_AUTH_EMULATOR_HOST is set, and VITE_FIREBASE_PROJECT_ID does not/);
  });

  it.each([
    ['with a scheme', 'http://127.0.0.1:9099'],
    ['without a port', '127.0.0.1'],
    ['with a path', '127.0.0.1:9099/auth'],
    ['with a port above 65535', '127.0.0.1:65536'],
  ])('refuses an emulator host %s', (_name, host) => {
    expect(() =>
      buildDefines('build', {
        ...BUILD,
        VITE_FIREBASE_PROJECT_ID: 'demo-cocotta',
        VITE_FIREBASE_AUTH_EMULATOR_HOST: host,
      }),
    ).toThrow(/VITE_FIREBASE_AUTH_EMULATOR_HOST has an invalid value/);
  });

  it.each([
    ['empty', ''],
    ['made of spaces', '   '],
  ])('reads an emulator host that is %s as no emulator, as Compose passes it', (_name, host) => {
    expect(
      buildDefines('build', { ...BUILD, VITE_FIREBASE_AUTH_EMULATOR_HOST: host })[
        'import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_HOST'
      ],
    ).toBe('""');
  });

  it('names the variable that is wrong, but never repeats its value', () => {
    let message = '';
    try {
      buildDefines('build', { ...BUILD, VITE_FIREBASE_PROJECT_ID: 'Not A Project' });
    } catch (error) {
      message = error instanceof Error ? error.message : '';
    }

    expect(message).toMatch(/^VITE_FIREBASE_PROJECT_ID has an invalid value/);
    expect(message).not.toContain('Not A Project');
  });

  it('uses the Auth emulator of Compose in development when Firebase is not set', () => {
    expect(firebaseDefines(buildDefines('serve', {}))).toEqual({
      apiKey: '"emulator-accepts-any-key"',
      projectId: '"demo-cocotta"',
      emulatorHost: '"127.0.0.1:9099"',
    });
  });

  it('keeps in development each setting of Firebase that the environment gives', () => {
    const defines = buildDefines('serve', {
      ...FIREBASE,
      VITE_FIREBASE_AUTH_EMULATOR_HOST: '',
    });

    expect(firebaseDefines(defines)).toEqual({
      apiKey: '"web-key-for-the-tests"',
      projectId: '"cocotta-test"',
      emulatorHost: '""',
    });
  });

  it('checks Firebase in development too, so a real project never meets the emulator', () => {
    expect(() => buildDefines('serve', { VITE_FIREBASE_PROJECT_ID: 'cocotta-test' })).toThrow(
      /VITE_FIREBASE_AUTH_EMULATOR_HOST is set, and VITE_FIREBASE_PROJECT_ID does not/,
    );
  });
});

// The content security policy of the built page (ADR-0014), from the settings that the build checks.
describe('buildContentSecurityPolicy', () => {
  /** The sources that the policy lets the page connect to. */
  function connectSources(policy: string): string[] {
    const directive = policy.split('; ').find((each) => each.startsWith('connect-src '));
    return directive?.split(' ').slice(1) ?? [];
  }

  it('lets a build for people connect to its API and Identity Platform, and nothing else', () => {
    expect(connectSources(buildContentSecurityPolicy(BUILD))).toEqual([
      "'self'",
      'https://api.cocotta.test',
      'https://identitytoolkit.googleapis.com',
      'https://securetoken.googleapis.com',
    ]);
  });

  it('adds the emulator only when the build names it, as Compose does', () => {
    const policy = buildContentSecurityPolicy({
      VITE_API_BASE_URL: 'http://127.0.0.1:3000',
      VITE_PHOTO_STORAGE_URL: 'http://127.0.0.1:9000',
      VITE_FIREBASE_API_KEY: 'emulator-accepts-any-key',
      VITE_FIREBASE_PROJECT_ID: 'demo-cocotta',
      VITE_FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
    });

    expect(connectSources(policy).at(-1)).toBe('http://127.0.0.1:9099');
  });

  it.each([
    ['empty', ''],
    ['made of spaces', '   '],
  ])('names no emulator when its variable is %s', (_name, host) => {
    expect(
      buildContentSecurityPolicy({ ...BUILD, VITE_FIREBASE_AUTH_EMULATOR_HOST: host }),
    ).not.toMatch(/http:\/\//);
  });

  it('adds the origin of Sentry only with a DSN', () => {
    expect(connectSources(buildContentSecurityPolicy({ ...BUILD, ...SENTRY })).at(-1)).toBe(
      'https://o1.ingest.de.sentry.io',
    );
    expect(buildContentSecurityPolicy({ ...BUILD, VITE_SENTRY_DSN: '' })).not.toContain('sentry');
  });

  it.each([
    ['without the address of the API', FIREBASE, /VITE_API_BASE_URL is required/],
    [
      'without the address of the photos',
      { ...API, ...FIREBASE },
      /VITE_PHOTO_STORAGE_URL is required/,
    ],
    [
      'with the emulator for a project that is not demo-',
      { ...BUILD, VITE_FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099' },
      /VITE_FIREBASE_AUTH_EMULATOR_HOST is set/,
    ],
    [
      'with a DSN but without the rest of Sentry',
      { ...BUILD, VITE_SENTRY_DSN: SENTRY.VITE_SENTRY_DSN },
      /VITE_SENTRY_ENVIRONMENT is required/,
    ],
  ])('refuses, as buildDefines does, a build %s', (_name, env, message) => {
    expect(() => buildContentSecurityPolicy(env)).toThrow(message);
  });
});
