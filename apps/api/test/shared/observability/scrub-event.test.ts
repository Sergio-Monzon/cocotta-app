import type { Breadcrumb, ErrorEvent, EventHint, Exception } from '@sentry/nestjs';
import { describe, expect, it } from 'vitest';

import { CodedError } from '../../../src/shared/errors/coded-error.js';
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
          // The text of an error holds whatever the code put in it, also what a person sent.
          value: 'No recipe fits marta, who is celiac',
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

/** What the SDK hands to `beforeSend` along with that event: the error that was thrown. */
const HINT: EventHint = { originalException: new Error('No recipe fits marta, who is celiac') };

/** What would leave the process: the SDK serializes the event as JSON. */
function sent(event: ErrorEvent | Breadcrumb | null): Record<string, unknown> {
  return JSON.parse(JSON.stringify(event)) as Record<string, unknown>;
}

/**
 * An event as the SDK builds it: the errors linked to the captured one as its cause first, each one
 * pointing at its parent, and the captured error last (`applyAggregateErrorsToEvent` in the SDK).
 */
function eventFrom(...exceptions: Exception[]): ErrorEvent {
  return { type: undefined, event_id: 'a1', exception: { values: exceptions } };
}

/** The text of each exception, as it would leave the process. */
function valuesSent(event: ErrorEvent, hint: EventHint): unknown[] {
  const { exception } = sent(scrubEvent(event, hint)) as { exception: { values: Exception[] } };
  return exception.values.map(({ value }) => value);
}

describe('scrubEvent', () => {
  it('keeps only the keys of a crash report', () => {
    expect(Object.keys(sent(scrubEvent(eventWithEverything(), HINT))).sort()).toEqual([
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
    const text = JSON.stringify(scrubEvent(eventWithEverything(), HINT));

    for (const value of PERSONAL) expect(text).not.toContain(value);
  });

  it('keeps the error, where it happened, and the source lines around it', () => {
    expect(sent(scrubEvent(eventWithEverything(), HINT)).exception).toEqual({
      values: [
        {
          type: 'Error',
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
    expect(sent(scrubEvent(eventWithEverything(), HINT)).sdk).toEqual({
      name: 'sentry.javascript.nestjs',
      version: '11.11.0',
      settings: { infer_ip: 'never' },
    });
  });

  it('keeps the request breadcrumbs without their query string, and drops the rest', () => {
    expect(sent(scrubEvent(eventWithEverything(), HINT)).breadcrumbs).toEqual([
      {
        type: 'http',
        category: 'http',
        level: 'info',
        timestamp: 2,
        data: { url: 'https://storage.cocotta.test/photo.jpg', method: 'GET', status_code: 200 },
      },
    ]);
  });

  it('hides the name of the file that a request asked the storage for (ADR-0016)', () => {
    const url = 'https://r2.example/photos/6F1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f/large.webp';
    const kept = scrubBreadcrumb({ category: 'http', data: { url, method: 'PUT' } });

    expect(kept?.data?.url).toBe('https://r2.example/photos/…/large.webp');
  });

  it('copes with an event that has no exception, no breadcrumbs and no SDK', () => {
    expect(sent(scrubEvent({ type: undefined, event_id: 'a1', level: 'error' }, {}))).toEqual({
      event_id: 'a1',
      level: 'error',
      sdk: { settings: { infer_ip: 'never' } },
    });
  });
});

// D-SENTRY (ADR-0006): no filter is complete against a health datum written in free text, so the
// text of an error never leaves. A `CodedError` sends its fixed code instead.
describe('scrubEvent and the text of an error', () => {
  /** The exception that the SDK builds from the error it captured. */
  function captured(type: string, value: string): Exception {
    return { type, value, mechanism: { type: 'generic', handled: true, exception_id: 0 } };
  }

  /** An error linked to the captured one as its cause. */
  function linked(type: string, value: string): Exception {
    return {
      type,
      value,
      mechanism: { type: 'chained', handled: true, source: 'cause', exception_id: 1, parent_id: 0 },
    };
  }

  it('drops the text of the captured error and of the error that caused it', () => {
    const error = new Error('No recipe fits marta, who is celiac', { cause: new Error('gluten') });
    const event = eventFrom(linked('Error', 'gluten'), captured('Error', error.message));

    expect(valuesSent(event, { originalException: error })).toEqual([undefined, undefined]);
  });

  it('sends the code of a coded error in place of its text', () => {
    const event = eventFrom(captured('CodedError', 'RECIPE_NOT_FOUND'));

    expect(valuesSent(event, { originalException: new CodedError('RECIPE_NOT_FOUND') })).toEqual([
      'RECIPE_NOT_FOUND',
    ]);
  });

  it('drops a text that looks like a code when the error is not a coded one', () => {
    const event = eventFrom(captured('Error', 'RECIPE_NOT_FOUND'));

    expect(valuesSent(event, { originalException: new Error('RECIPE_NOT_FOUND') })).toEqual([
      undefined,
    ]);
  });

  it('sends the code of a coded error, and never the text of what caused it', () => {
    const error = new CodedError('RECIPE_NOT_SAVED', { cause: new Error('gluten for marta') });
    const event = eventFrom(
      linked('Error', 'gluten for marta'),
      captured('CodedError', 'RECIPE_NOT_SAVED'),
    );

    expect(valuesSent(event, { originalException: error })).toEqual([
      undefined,
      'RECIPE_NOT_SAVED',
    ]);
  });

  it('drops a linked exception that repeats the code, since nothing proves where it came from', () => {
    // React's handler, in the web, links a copy of the error with the same text as its cause.
    const copy = linked('React ErrorBoundary CodedError', 'RECIPE_NOT_SAVED');
    const hint = { originalException: new CodedError('RECIPE_NOT_SAVED') };

    expect(valuesSent(eventFrom(copy, captured('CodedError', 'RECIPE_NOT_SAVED')), hint)).toEqual([
      undefined,
      'RECIPE_NOT_SAVED',
    ]);
    // Last, but linked to a parent: not the captured error either.
    expect(valuesSent(eventFrom(copy), hint)).toEqual([undefined]);
  });

  it('drops the text of the captured exception when it is not the code of the coded error', () => {
    const event = eventFrom(captured('CodedError', 'No recipe fits marta'));

    expect(valuesSent(event, { originalException: new CodedError('RECIPE_NOT_FOUND') })).toEqual([
      undefined,
    ]);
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
