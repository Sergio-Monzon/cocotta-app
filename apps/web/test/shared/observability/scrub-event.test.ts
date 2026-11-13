import type { Breadcrumb, ErrorEvent } from '@sentry/react';
import { describe, expect, it } from 'vitest';

import { scrubBreadcrumb, scrubEvent } from '../../../src/shared/observability/scrub-event';

// Everything here that is not part of a crash report stands for data about a person (rule 21).
const PERSONAL = ['gluten', 'celiac', 'marta', 'cocotta-secret', '203.0.113.7', 'Mozilla'];

const PAGE = 'https://cocotta.test/recetas?alergeno=gluten#marta';

/** As much as the browser SDK, an integration or a careless `setContext` could attach. */
function eventWithEverything(): ErrorEvent {
  return {
    type: undefined,
    event_id: 'a1b2c3',
    timestamp: 1_790_000_000,
    platform: 'javascript',
    level: 'error',
    environment: 'test',
    release: 'cocotta-web@test',
    transaction: '/recetas?alergeno=gluten',
    message: 'gluten',
    sdk: { name: 'sentry.javascript.react', version: '11.11.0', settings: { infer_ip: 'auto' } },
    // What the browser SDK takes from the page.
    request: { url: PAGE, headers: { 'User-Agent': 'Mozilla/5.0', Referer: PAGE } },
    user: { id: '7', ip_address: '203.0.113.7' },
    tags: { allergen: 'gluten' },
    extra: { profile: { diet: 'celiac' } },
    contexts: { culture: { timezone: 'Europe/Madrid' }, react: { version: '19.3.1' } },
    exception: {
      values: [
        {
          type: 'TypeError',
          value: 'Cannot read properties of undefined',
          mechanism: {
            type: 'auto.function.react.error_handler',
            handled: false,
            data: { x: 'gluten' },
          },
          stacktrace: {
            frames: [
              {
                filename: 'https://cocotta.test/assets/index-abc.js?alergeno=gluten#marta',
                abs_path: 'https://cocotta.test/assets/index-abc.js?alergeno=gluten',
                function: 'RecipeView',
                lineno: 1,
                colno: 2048,
                in_app: true,
                vars: { allergens: ['gluten'] },
              },
            ],
          },
        },
      ],
    },
    breadcrumbs: [
      { category: 'console', level: 'log', message: 'marta: gluten', timestamp: 1 },
      { category: 'ui.click', message: 'button[aria-label="Sin gluten"]', timestamp: 2 },
      {
        type: 'http',
        category: 'fetch',
        level: 'info',
        timestamp: 3,
        data: {
          url: 'https://api.cocotta.test/recipes?allergens=gluten',
          method: 'GET',
          status_code: 200,
        },
      },
      {
        category: 'navigation',
        timestamp: 4,
        data: { from: '/perfil?dieta=celiac', to: '/recetas#gluten' },
      },
    ],
  };
}

function sent(value: ErrorEvent | Breadcrumb | null): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
}

describe('scrubEvent', () => {
  it('keeps only the keys of a crash report', () => {
    expect(Object.keys(sent(scrubEvent(eventWithEverything()))).sort()).toEqual([
      'breadcrumbs',
      'environment',
      'event_id',
      'exception',
      'level',
      'platform',
      'release',
      'sdk',
      'timestamp',
    ]);
  });

  it('sends nothing about the person, the page or the browser', () => {
    const text = JSON.stringify(scrubEvent(eventWithEverything()));

    for (const value of PERSONAL) expect(text).not.toContain(value);
  });

  it('keeps the error and where it happened, with the script addresses cut before the query', () => {
    expect(sent(scrubEvent(eventWithEverything())).exception).toEqual({
      values: [
        {
          type: 'TypeError',
          value: 'Cannot read properties of undefined',
          mechanism: { type: 'auto.function.react.error_handler', handled: false },
          stacktrace: {
            frames: [
              {
                filename: 'https://cocotta.test/assets/index-abc.js',
                abs_path: 'https://cocotta.test/assets/index-abc.js',
                function: 'RecipeView',
                lineno: 1,
                colno: 2048,
                in_app: true,
              },
            ],
          },
        },
      ],
    });
  });

  it('tells Sentry never to work out the IP address of the visitor', () => {
    expect(sent(scrubEvent(eventWithEverything())).sdk).toEqual({
      name: 'sentry.javascript.react',
      version: '11.11.0',
      settings: { infer_ip: 'never' },
    });
  });

  it('keeps requests and page changes without their query string, and drops the rest', () => {
    expect(sent(scrubEvent(eventWithEverything())).breadcrumbs).toEqual([
      {
        type: 'http',
        category: 'fetch',
        level: 'info',
        timestamp: 3,
        data: { url: 'https://api.cocotta.test/recipes', method: 'GET', status_code: 200 },
      },
      { category: 'navigation', timestamp: 4, data: { from: '/perfil', to: '/recetas' } },
    ]);
  });

  it('copes with an event that has no exception, no breadcrumbs and no SDK', () => {
    expect(sent(scrubEvent({ type: undefined, event_id: 'a1' }))).toEqual({
      event_id: 'a1',
      sdk: { settings: { infer_ip: 'never' } },
    });
  });
});

describe('scrubBreadcrumb', () => {
  it.each([['console'], ['ui.click'], ['ui.input'], ['sentry.event'], [undefined]])(
    'drops a breadcrumb of the category %j, which can hold any text',
    (category) => {
      expect(scrubBreadcrumb({ category, message: 'gluten', timestamp: 1 })).toBeNull();
    },
  );

  it('keeps an XMLHttpRequest like a fetch, without its body', () => {
    expect(
      sent(
        scrubBreadcrumb({
          type: 'http',
          category: 'xhr',
          data: { url: '/me?diet=celiac', method: 'PUT', status_code: 500, body: 'celiac' },
        }),
      ),
    ).toEqual({
      type: 'http',
      category: 'xhr',
      data: { url: '/me', method: 'PUT', status_code: 500 },
    });
  });

  it('leaves out what is not text where text is expected', () => {
    expect(sent(scrubBreadcrumb({ category: 'navigation', data: { from: 1, to: null } }))).toEqual({
      category: 'navigation',
      data: {},
    });
  });
});
