import { close, flush } from '@sentry/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { ReportError } from '../../../src/shared/observability/report-errors';
import { startSentry } from '../../../src/shared/observability/sentry';
import { startFakeSentry, type FakeSentry } from './fake-sentry';

// What a visit could leave around an error. None of it may reach Sentry (rule 21).
const PERSONAL = ['gluten', 'celiac', 'marta', 'cocotta-secret'];

// The real SDK and its real transport, in jsdom, with a DSN that points at a local fake: nothing
// leaves the machine. A Vitest file runs in its own process, so Sentry starts here only.
describe('Sentry in the web, with a DSN', () => {
  let sentry: FakeSentry;
  let report: ReportError;

  beforeAll(async () => {
    sentry = await startFakeSentry();
    window.history.replaceState({}, '', '/recetas?alergeno=gluten#marta');
    document.cookie = 'session=cocotta-secret';
    report = startSentry({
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

  it('reports a React error without the page, cookies, headers, IP or the text of the logs', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    console.log('marta follows a celiac diet');
    window.history.pushState({}, '', '/perfil?dieta=celiac');
    const origin = new URL(sentry.dsn).origin;
    await fetch(`${origin}/recipes?allergens=gluten`);

    report(new Error('The recipe could not be shown'), { componentStack: '\n    at RecipeView' });
    await flush(5000);

    const events = sentry.events();
    expect(events).toHaveLength(1);
    const [event] = events;
    expect(event).toMatchObject({
      environment: 'test',
      release: 'cocotta-web@test',
      sdk: { settings: { infer_ip: 'never' } },
      exception: {
        values: expect.arrayContaining([
          expect.objectContaining({
            value: 'The recipe could not be shown',
            mechanism: expect.objectContaining({ handled: false }) as unknown,
          }),
        ]) as unknown,
      },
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
});
