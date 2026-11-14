import { describe, expect, it } from 'vitest';

import { buildDefines } from '../../src/app/build-defines';

const API = { VITE_API_BASE_URL: 'https://api.cocotta.test' };

// A complete and obviously fake Sentry configuration. A DSN only lets someone send events.
const SENTRY = {
  VITE_SENTRY_DSN: 'https://public@o1.ingest.de.sentry.io/3',
  VITE_SENTRY_ENVIRONMENT: 'test',
  VITE_SENTRY_RELEASE: 'cocotta-web@test',
  VITE_SENTRY_SAMPLE_RATE: '1',
};

// What `vite.config.ts` writes into the code in place of `import.meta.env` (ADR-0006).
describe('buildDefines', () => {
  it('writes the address of the API into the code', () => {
    expect(buildDefines('build', API)['import.meta.env.VITE_API_BASE_URL']).toBe(
      '"https://api.cocotta.test"',
    );
  });

  it('refuses to build without the address of the API, which would call each visitor', () => {
    expect(() => buildDefines('build', {})).toThrow(/VITE_API_BASE_URL is required/);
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
    expect(buildDefines('build', { ...API, ...sentry })['import.meta.env.VITE_SENTRY_DSN']).toBe(
      '""',
    );
  });

  it('writes the DSN when the configuration of Sentry is complete', () => {
    expect(buildDefines('build', { ...API, ...SENTRY })['import.meta.env.VITE_SENTRY_DSN']).toBe(
      JSON.stringify(SENTRY.VITE_SENTRY_DSN),
    );
  });

  it.each([
    ['the environment', 'VITE_SENTRY_ENVIRONMENT'],
    ['the release', 'VITE_SENTRY_RELEASE'],
    ['the sample rate', 'VITE_SENTRY_SAMPLE_RATE'],
  ])('refuses to build with a DSN but without %s', (_name, variable) => {
    expect(() => buildDefines('build', { ...API, ...SENTRY, [variable]: '' })).toThrow(
      new RegExp(`${variable} is required`),
    );
  });

  it('checks Sentry in development too, so a wrong value shows before the build', () => {
    expect(() =>
      buildDefines('serve', { ...SENTRY, VITE_SENTRY_SAMPLE_RATE: 'all of them' }),
    ).toThrow(/VITE_SENTRY_SAMPLE_RATE/);
  });
});
