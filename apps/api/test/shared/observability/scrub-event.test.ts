import type { Breadcrumb, ErrorEvent } from '@sentry/nestjs';
import { describe, expect, it } from 'vitest';

import { scrubBreadcrumb, scrubEvent } from '../../../src/shared/observability/scrub-event.js';

// Everything here that is not part of a crash report stands for data about a person: an allergen,
// a diet, a session, an address. None of it may reach Sentry (ADR-0006, rule 21).
const PERSONAL = ['gluten', 'celiac', 'marta', 'cocotta-secret', '203.0.113.7'];

/** As much as the SDK, an integration or a careless `setContext` could attach to an event. */
function eventWithEverything(): ErrorEvent {
  return {
    type: undefined,
    event_id: 'a1b2c3',
    timestamp: 1_790_000_000,
    platform: 'node',
    level: 'error',
    environment: 'test',
    release: 'cocotta-api@test',
    server_name: 'marta-laptop',
    transaction: 'POST /recipes?allergen=gluten',
    message: 'gluten',
    logentry: { message: 'Profile of %s', params: ['marta'] },
    fingerprint: ['gluten'],
    sdk: {
      name: 'sentry.javascript.nestjs',
      version: '11.11.0',
      integrations: ['Http'],
      settings: { infer_ip: 'auto' },
    },
    request: {
      url: 'https://api.cocotta.test/recipes?allergen=gluten',
      method: 'POST',
      data: '{"allergens":["gluten"]}',
      query_string: 'allergen=gluten',
      cookies: { session: 'cocotta-secret' },
      headers: { authorization: 'Bearer cocotta-secret', 'x-forwarded-for': '203.0.113.7' },
    },
    user: { id: '7', email: 'marta@cocotta.test', ip_address: '203.0.113.7' },
    tags: { allergen: 'gluten' },
    extra: { profile: { diet: 'celiac' } },
    contexts: { person: { diet: 'celiac' }, os: { name: 'marta-laptop' } },
    modules: { gluten: '1.0.0' },
    exception: {
      values: [
        {
          type: 'Error',
          value: 'Something broke',
          module: 'recipes',
          mechanism: {
            type: 'auto.http.nestjs.exception_filter',
            handled: false,
            data: { allergen: 'gluten' },
            source: 'cause',
            exception_id: 1,
            parent_id: 0,
          },
          stacktrace: {
            frames: [
              {
                filename: '/app/dist/recipes/publish.js',
                abs_path: '/app/dist/recipes/publish.js',
                function: 'publish',
                module: 'recipes.publish',
                lineno: 12,
                colno: 7,
                in_app: true,
                pre_context: ['const recipe = load();'],
                context_line: '  throw new Error("Something broke");',
                post_context: ['}'],
                vars: { allergens: ['gluten'], alias: 'marta' },
              },
            ],
          },
        },
      ],
    },
    breadcrumbs: [
      {
        type: 'default',
        category: 'console',
        level: 'log',
        message: 'marta: gluten',
        timestamp: 1,
      },
      {
        type: 'http',
        category: 'http',
        level: 'info',
        timestamp: 2,
        data: {
          // As Node's `http` module reports it in SDK 11.
          url: 'https://storage.cocotta.test/photo.jpg?X-Amz-Signature=cocotta-secret#gluten',
          'http.request.method': 'GET',
          status_code: 200,
          'url.query': 'X-Amz-Signature=cocotta-secret',
          'url.fragment': 'gluten',
          request_body: 'gluten',
        },
      },
    ],
  };
}

/** What would leave the process: the SDK serializes the event as JSON. */
function sent(event: ErrorEvent | Breadcrumb | null): Record<string, unknown> {
  return JSON.parse(JSON.stringify(event)) as Record<string, unknown>;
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

  it('sends nothing about the person, the request or the machine', () => {
    const text = JSON.stringify(scrubEvent(eventWithEverything()));

    for (const value of PERSONAL) expect(text).not.toContain(value);
  });

  it('keeps the error, where it happened, and the source lines around it', () => {
    expect(sent(scrubEvent(eventWithEverything())).exception).toEqual({
      values: [
        {
          type: 'Error',
          value: 'Something broke',
          module: 'recipes',
          mechanism: {
            type: 'auto.http.nestjs.exception_filter',
            handled: false,
            source: 'cause',
            exception_id: 1,
            parent_id: 0,
          },
          stacktrace: {
            frames: [
              {
                filename: '/app/dist/recipes/publish.js',
                abs_path: '/app/dist/recipes/publish.js',
                function: 'publish',
                module: 'recipes.publish',
                lineno: 12,
                colno: 7,
                in_app: true,
                pre_context: ['const recipe = load();'],
                context_line: '  throw new Error("Something broke");',
                post_context: ['}'],
              },
            ],
          },
        },
      ],
    });
  });

  it('tells Sentry never to work out the IP address of the sender', () => {
    expect(sent(scrubEvent(eventWithEverything())).sdk).toEqual({
      name: 'sentry.javascript.nestjs',
      version: '11.11.0',
      settings: { infer_ip: 'never' },
    });
  });

  it('keeps the request breadcrumbs without their query string, and drops the rest', () => {
    expect(sent(scrubEvent(eventWithEverything())).breadcrumbs).toEqual([
      {
        type: 'http',
        category: 'http',
        level: 'info',
        timestamp: 2,
        data: { url: 'https://storage.cocotta.test/photo.jpg', method: 'GET', status_code: 200 },
      },
    ]);
  });

  it('copes with an event that has no exception, no breadcrumbs and no SDK', () => {
    expect(sent(scrubEvent({ type: undefined, event_id: 'a1', level: 'error' }))).toEqual({
      event_id: 'a1',
      level: 'error',
      sdk: { settings: { infer_ip: 'never' } },
    });
  });
});

describe('scrubBreadcrumb', () => {
  it.each([['console'], ['ui.click'], ['navigation'], ['sentry.event'], [undefined]])(
    'drops a breadcrumb of the category %j, which can hold any text',
    (category) => {
      expect(scrubBreadcrumb({ category, message: 'gluten', timestamp: 1 })).toBeNull();
    },
  );

  it('keeps the method, the status and the address without its query string of a request', () => {
    expect(
      sent(
        scrubBreadcrumb({
          type: 'http',
          category: 'fetch',
          level: 'warning',
          timestamp: 3,
          message: 'gluten',
          data: { url: '/me/allergens?list=gluten', method: 'PUT', status_code: 409, body: 'x' },
        }),
      ),
    ).toEqual({
      type: 'http',
      category: 'fetch',
      level: 'warning',
      timestamp: 3,
      data: { url: '/me/allergens', method: 'PUT', status_code: 409 },
    });
  });

  it('leaves out an address or a method that is not text', () => {
    expect(sent(scrubBreadcrumb({ category: 'http', data: { url: 7, method: {} } }))).toEqual({
      category: 'http',
      data: {},
    });
  });
});
