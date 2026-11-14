import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  startErrorReporting,
  type ReportError,
  type SentryModule,
} from '../../../src/shared/observability/report-errors';

const ENV = {
  VITE_SENTRY_DSN: 'https://public@o1.ingest.de.sentry.io/3',
  VITE_SENTRY_ENVIRONMENT: 'test',
  VITE_SENTRY_RELEASE: 'cocotta-web@test',
  VITE_SENTRY_SAMPLE_RATE: '1',
};

/** A chunk that arrives when the test says so, with a Sentry that only remembers what it got. */
function deferredSentry() {
  const reported: Parameters<ReportError>[] = [];
  const startSentry = vi.fn<SentryModule['startSentry']>(
    () =>
      (...args) =>
        reported.push(args),
  );
  let arrive: () => void = () => undefined;
  let fail: () => void = () => undefined;
  const chunk = new Promise<SentryModule>((resolve, reject) => {
    arrive = () => {
      resolve({ startSentry });
    };
    fail = () => {
      reject(new Error('Failed to fetch dynamically imported module'));
    };
  });
  const load = vi.fn(() => chunk);
  return { load, startSentry, reported, arrive, fail, chunk };
}

describe('startErrorReporting', () => {
  beforeEach(() => {
    // React stops logging the errors that reach a callback, so the reporter logs them itself.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads nothing and leaves React its own handling when there is no DSN', () => {
    const sentry = deferredSentry();

    expect(startErrorReporting({ ...ENV, VITE_SENTRY_DSN: '' }, sentry.load)).toBeUndefined();
    expect(sentry.load).not.toHaveBeenCalled();
  });

  it('starts loading Sentry at once, and starts it with the settings of the build', async () => {
    const sentry = deferredSentry();

    startErrorReporting(ENV, sentry.load);
    sentry.arrive();
    await sentry.chunk;

    expect(sentry.load).toHaveBeenCalledOnce();
    expect(sentry.startSentry).toHaveBeenCalledWith({
      dsn: ENV.VITE_SENTRY_DSN,
      environment: 'test',
      release: 'cocotta-web@test',
      sampleRate: 1,
    });
  });

  it('keeps the errors that arrive while the chunk downloads, and sends them in order', async () => {
    const sentry = deferredSentry();
    const report = startErrorReporting(ENV, sentry.load);
    const first = new Error('first');
    const second = new Error('second');

    report?.(first, { componentStack: 'at Recipe' });
    report?.(second, {});
    expect(sentry.reported).toEqual([]);
    sentry.arrive();
    await sentry.chunk;

    expect(sentry.reported).toEqual([
      [first, { componentStack: 'at Recipe' }],
      [second, {}],
    ]);
  });

  it('sends straight away once Sentry is ready, and still logs each error', async () => {
    const sentry = deferredSentry();
    const report = startErrorReporting(ENV, sentry.load);
    sentry.arrive();
    await sentry.chunk;
    const error = new Error('later');

    report?.(error, {});

    expect(sentry.reported).toEqual([[error, {}]]);
    expect(console.error).toHaveBeenCalledWith(error);
  });

  it('keeps at most 20 errors waiting, so a loop cannot fill the memory', async () => {
    const sentry = deferredSentry();
    const report = startErrorReporting(ENV, sentry.load);

    for (let index = 0; index < 25; index += 1) report?.(new Error(String(index)), {});
    sentry.arrive();
    await sentry.chunk;

    expect(sentry.reported).toHaveLength(20);
  });

  it('keeps the app working when the chunk never arrives, and stops keeping errors', async () => {
    const sentry = deferredSentry();
    const report = startErrorReporting(ENV, sentry.load);
    report?.(new Error('before'), {});

    sentry.fail();
    await expect(sentry.chunk).rejects.toThrow();
    await Promise.resolve();
    report?.(new Error('after'), {});

    expect(sentry.startSentry).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledTimes(2);
  });

  // A failure inside Sentry must not break the page, nor leave a rejected promise that nobody
  // handles. Reporting stops for the rest of the visit: the page goes on, and logs the failure.
  describe('when Sentry itself fails', () => {
    const unhandled = vi.fn();
    const failure = new Error('Sentry failed');

    beforeEach(() => {
      unhandled.mockClear();
      process.on('unhandledRejection', unhandled);
    });

    afterEach(() => {
      process.off('unhandledRejection', unhandled);
    });

    /** Node reports an unhandled rejection once the microtasks run out, before the next timer. */
    async function settled(): Promise<void> {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    it('stops reporting when Sentry cannot start, and leaves no rejection unhandled', async () => {
      const sentry = deferredSentry();
      sentry.startSentry.mockImplementation(() => {
        throw failure;
      });
      const report = startErrorReporting(ENV, sentry.load);
      report?.(new Error('before'), {});

      sentry.arrive();
      await sentry.chunk;
      await settled();
      report?.(new Error('after'), {});

      expect(unhandled).not.toHaveBeenCalled();
      expect(sentry.startSentry).toHaveBeenCalledOnce();
      expect(console.error).toHaveBeenCalledWith(failure);
    });

    it('stops reporting when a waiting error fails to go out, and sends nothing more', async () => {
      const sentry = deferredSentry();
      const failing = vi.fn<ReportError>(() => {
        throw failure;
      });
      sentry.startSentry.mockReturnValue(failing);
      const report = startErrorReporting(ENV, sentry.load);
      report?.(new Error('first'), {});
      report?.(new Error('second'), {});

      sentry.arrive();
      await sentry.chunk;
      await settled();

      expect(() => report?.(new Error('third'), {})).not.toThrow();
      expect(unhandled).not.toHaveBeenCalled();
      expect(failing).toHaveBeenCalledOnce();
      expect(console.error).toHaveBeenCalledWith(failure);
    });

    it('stops reporting when an error fails to go out once Sentry is ready, without throwing to React', async () => {
      const sentry = deferredSentry();
      const failing = vi.fn<ReportError>(() => {
        throw failure;
      });
      sentry.startSentry.mockReturnValue(failing);
      const report = startErrorReporting(ENV, sentry.load);
      sentry.arrive();
      await sentry.chunk;

      expect(() => report?.(new Error('first'), {})).not.toThrow();
      report?.(new Error('second'), {});

      expect(failing).toHaveBeenCalledOnce();
      expect(console.error).toHaveBeenCalledWith(failure);
    });
  });
});
