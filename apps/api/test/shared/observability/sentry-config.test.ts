import { describe, expect, it } from 'vitest';

import { readSentryConfig } from '../../../src/shared/observability/sentry-config.js';

function catchError(run: () => unknown): Error {
  try {
    run();
  } catch (error) {
    if (error instanceof Error) return error;
  }
  throw new Error('Expected an error.');
}

const DSN = 'https://public@o1.ingest.de.sentry.io/2';
const COMPLETE = {
  SENTRY_DSN: DSN,
  SENTRY_ENVIRONMENT: 'staging',
  SENTRY_RELEASE: 'cocotta-api@0.1.0',
  SENTRY_SAMPLE_RATE: '0.5',
};

describe('readSentryConfig', () => {
  it.each([[undefined], [''], ['   ']])('leaves Sentry off when SENTRY_DSN is %j', (dsn) => {
    // The rest is not even read: without a DSN, nothing about Sentry can stop the API.
    expect(
      readSentryConfig({ SENTRY_DSN: dsn, SENTRY_SAMPLE_RATE: 'not a number' }),
    ).toBeUndefined();
  });

  it('reads the four settings, without the spaces around them', () => {
    expect(
      readSentryConfig({
        SENTRY_DSN: ` ${DSN} `,
        SENTRY_ENVIRONMENT: ' staging ',
        SENTRY_RELEASE: ' cocotta-api@0.1.0 ',
        SENTRY_SAMPLE_RATE: ' 0.5 ',
      }),
    ).toEqual({
      dsn: DSN,
      environment: 'staging',
      release: 'cocotta-api@0.1.0',
      sampleRate: 0.5,
    });
  });

  it.each([['0'], ['1']])('accepts the sample rate %s, the ends of the range', (rate) => {
    expect(readSentryConfig({ ...COMPLETE, SENTRY_SAMPLE_RATE: rate })?.sampleRate).toBe(
      Number(rate),
    );
  });

  // With a DSN, a missing or wrong value means settings that nobody meant, so the API refuses to
  // start instead of guessing. None of them has a default that could pass for production.
  it.each([
    ['no environment', { SENTRY_ENVIRONMENT: '' }, /SENTRY_ENVIRONMENT/],
    ['no release', { SENTRY_RELEASE: undefined }, /SENTRY_RELEASE/],
    ['no sample rate', { SENTRY_SAMPLE_RATE: '' }, /SENTRY_SAMPLE_RATE/],
    ['a sample rate that is not a number', { SENTRY_SAMPLE_RATE: 'all' }, /SENTRY_SAMPLE_RATE/],
    ['a sample rate below 0', { SENTRY_SAMPLE_RATE: '-0.1' }, /SENTRY_SAMPLE_RATE/],
    ['a sample rate above 1', { SENTRY_SAMPLE_RATE: '1.5' }, /SENTRY_SAMPLE_RATE/],
    ['a DSN that is not a URL', { SENTRY_DSN: 'sentry' }, /SENTRY_DSN/],
    ['a DSN that is not HTTP', { SENTRY_DSN: 'ftp://public@sentry.test/2' }, /SENTRY_DSN/],
    ['a DSN with no public key', { SENTRY_DSN: 'https://sentry.test/2' }, /SENTRY_DSN/],
    ['a DSN with no project', { SENTRY_DSN: 'https://public@sentry.test/' }, /SENTRY_DSN/],
    [
      'a DSN with a secret key',
      { SENTRY_DSN: 'https://public:secret@sentry.test/2' },
      /SENTRY_DSN/,
    ],
    // The SDK would read it on its own and start tracing, which ADR-0006 leaves out.
    ['a traces sample rate', { SENTRY_TRACES_SAMPLE_RATE: '0.1' }, /SENTRY_TRACES_SAMPLE_RATE/],
  ])('rejects %s', (_name, change, message) => {
    expect(() => readSentryConfig({ ...COMPLETE, ...change })).toThrow(message);
  });

  it('never repeats the DSN in its error, because logs keep what they are given', () => {
    const error = catchError(() =>
      readSentryConfig({ ...COMPLETE, SENTRY_DSN: 'https://k3y-abc:k3y-def@x.test/2' }),
    );

    expect(error.message).toMatch(/SENTRY_DSN/);
    expect(error.message).not.toMatch(/k3y|x\.test/);
  });
});
