import { describe, expect, it } from 'vitest';

import { readSentryConfig } from '../../../src/shared/observability/sentry-config';

const DSN = 'https://public@o1.ingest.de.sentry.io/3';
const COMPLETE = {
  VITE_SENTRY_DSN: DSN,
  VITE_SENTRY_ENVIRONMENT: 'staging',
  VITE_SENTRY_RELEASE: 'cocotta-web@0.1.0',
  VITE_SENTRY_SAMPLE_RATE: '0.5',
};

// The build calls it, so a wrong value stops the build instead of reaching people (ADR-0006).
describe('readSentryConfig', () => {
  it.each([[undefined], [''], ['   ']])('leaves Sentry off when VITE_SENTRY_DSN is %j', (dsn) => {
    expect(
      readSentryConfig({ VITE_SENTRY_DSN: dsn, VITE_SENTRY_SAMPLE_RATE: 'not a number' }),
    ).toBeUndefined();
  });

  it('reads the four settings, without the spaces around them', () => {
    expect(
      readSentryConfig({
        VITE_SENTRY_DSN: ` ${DSN} `,
        VITE_SENTRY_ENVIRONMENT: ' staging ',
        VITE_SENTRY_RELEASE: ' cocotta-web@0.1.0 ',
        VITE_SENTRY_SAMPLE_RATE: ' 0.5 ',
      }),
    ).toEqual({ dsn: DSN, environment: 'staging', release: 'cocotta-web@0.1.0', sampleRate: 0.5 });
  });

  it.each([['0'], ['1']])('accepts the sample rate %s, the ends of the range', (rate) => {
    expect(readSentryConfig({ ...COMPLETE, VITE_SENTRY_SAMPLE_RATE: rate })?.sampleRate).toBe(
      Number(rate),
    );
  });

  it.each([
    ['no environment', { VITE_SENTRY_ENVIRONMENT: '' }, /VITE_SENTRY_ENVIRONMENT/],
    ['no release', { VITE_SENTRY_RELEASE: undefined }, /VITE_SENTRY_RELEASE/],
    ['no sample rate', { VITE_SENTRY_SAMPLE_RATE: '' }, /VITE_SENTRY_SAMPLE_RATE/],
    ['a sample rate that is not a number', { VITE_SENTRY_SAMPLE_RATE: 'all' }, /SAMPLE_RATE/],
    ['a sample rate below 0', { VITE_SENTRY_SAMPLE_RATE: '-0.1' }, /VITE_SENTRY_SAMPLE_RATE/],
    ['a sample rate above 1', { VITE_SENTRY_SAMPLE_RATE: '1.5' }, /VITE_SENTRY_SAMPLE_RATE/],
    ['a DSN that is not a URL', { VITE_SENTRY_DSN: 'sentry' }, /VITE_SENTRY_DSN/],
    ['a DSN that is not HTTP', { VITE_SENTRY_DSN: 'ftp://public@sentry.test/3' }, /SENTRY_DSN/],
    ['a DSN with no public key', { VITE_SENTRY_DSN: 'https://sentry.test/3' }, /VITE_SENTRY_DSN/],
    ['a DSN with no project', { VITE_SENTRY_DSN: 'https://public@sentry.test/' }, /SENTRY_DSN/],
    // It would end up in the public JavaScript.
    [
      'a DSN with a secret key',
      { VITE_SENTRY_DSN: 'https://public:secret@sentry.test/3' },
      /VITE_SENTRY_DSN/,
    ],
  ])('rejects %s', (_name, change, message) => {
    expect(() => readSentryConfig({ ...COMPLETE, ...change })).toThrow(message);
  });
});
