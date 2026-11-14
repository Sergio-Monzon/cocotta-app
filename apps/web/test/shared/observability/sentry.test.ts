import { close, flush } from '@sentry/react';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { CodedError } from '../../../src/shared/errors/coded-error';
import type { ErrorReporter } from '../../../src/shared/observability/report-errors';
import { startSentry } from '../../../src/shared/observability/sentry';
import { startFakeSentry, type FakeSentry } from './fake-sentry';

// What a visit could leave around an error. None of it may reach Sentry (rule 21).
const PERSONAL = ['gluten', 'celiac', 'marta', 'cocotta-secret'];

// The real SDK and its real transport, in jsdom, with a DSN that points at a local fake: nothing
// leaves the machine. A Vitest file runs in its own process, so Sentry starts here only.
describe('Sentry in the web, with a DSN', () => {
  let sentry: FakeSentry;
  let reporter: ErrorReporter;

  beforeAll(async () => {
    sentry = await startFakeSentry();
    window.history.replaceState({}, '', '/recetas?alergeno=gluten#marta');
    document.cookie = 'session=cocotta-secret';
    reporter = startSentry({
      dsn: sentry.dsn,
      environment: 'test',
      release: 'cocotta-web@test',
      sampleRate: 1,
    });
  });

  afterAll(async () => {
    await close();
    await sentry.close();
  });

  beforeEach(() => {
    sentry.envelopes.length = 0;
  });

  /** Each exception of the event: the errors linked as a cause first, the captured error last. */
  function exceptionsOf(event: Record<string, unknown> | undefined): Record<string, unknown>[] {
    return (event?.exception as { values: Record<string, unknown>[] }).values;
  }

  it('reports a React error without its text, the page, cookies, headers, IP or the logs', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    console.log('marta follows a celiac diet');
    window.history.pushState({}, '', '/perfil?dieta=celiac');
    const origin = new URL(sentry.dsn).origin;
    await fetch(`${origin}/recipes?allergens=gluten`);

    reporter.reactError(new Error('No recipe fits marta, who is celiac'), {
      componentStack: '\n    at RecipeView',
    });
    await flush(5000);

    const events = sentry.events();
    expect(events).toHaveLength(1);
    const [event] = events;
    // Its text never leaves (D-SENTRY), nor the copy that React links to it as its cause.
    expect(exceptionsOf(event).at(-1)).toMatchObject({
      type: 'Error',
      mechanism: { handled: false },
    });
    for (const exception of exceptionsOf(event)) expect(exception).not.toHaveProperty('value');
    expect(event).toMatchObject({
      environment: 'test',
      release: 'cocotta-web@test',
      sdk: { settings: { infer_ip: 'never' } },
      breadcrumbs: [
        { category: 'navigation', data: { from: '/recetas', to: '/perfil' } },
        { category: 'fetch', data: { url: `${origin}/recipes`, method: 'GET', status_code: 200 } },
      ],
    });
    for (const key of ['request', 'user', 'contexts', 'tags', 'extra', 'transaction']) {
      expect(event).not.toHaveProperty(key);
    }
    // The whole envelope, headers included, as it arrived.
    for (const value of PERSONAL) expect(sentry.envelopes.join('\n')).not.toContain(value);
    // Only the error: no session for the visit, no span and no count of discarded events.
    expect(sentry.itemTypes()).toEqual(['event']);
  });

  it('reports the code of a coded error that React caught, and no text', async () => {
    reporter.reactError(new CodedError('RECIPE_NOT_SHOWN'), {
      componentStack: '\n    at RecipeView',
    });
    await flush(5000);

    const [event] = sentry.events();
    expect(exceptionsOf(event)).toMatchObject([
      { type: 'React ErrorBoundary CodedError', mechanism: { source: 'cause' } },
      { type: 'CodedError', value: 'RECIPE_NOT_SHOWN' },
    ]);
    expect(exceptionsOf(event)[0]).not.toHaveProperty('value');
  });

  it('reports an error that the page handled as handled, with its code and not its cause', async () => {
    const cause = new Error('Unexpected value "marta" in the answer');

    reporter.handledError(new CodedError('API_CONTRACT_MISMATCH', { cause }));
    await flush(5000);

    const [event] = sentry.events();
    expect(exceptionsOf(event)).toMatchObject([
      { type: 'Error', mechanism: { source: 'cause' } },
      { type: 'CodedError', value: 'API_CONTRACT_MISMATCH', mechanism: { handled: true } },
    ]);
    expect(exceptionsOf(event)[0]).not.toHaveProperty('value');
    for (const value of PERSONAL) expect(sentry.envelopes.join('\n')).not.toContain(value);
  });
});
