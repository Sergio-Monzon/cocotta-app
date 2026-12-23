import type { Breadcrumb, ErrorEvent, EventHint, Exception } from '@sentry/react';
import { describe, expect, it } from 'vitest';

import { CodedError } from '../../../src/shared/errors/coded-error';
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
          // The text of an error holds whatever the code put in it, also what a person wrote.
          value: 'Cannot read properties of undefined (reading "marta")',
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

/** What the SDK hands to `beforeSend` along with that event: the error that was thrown. */
const HINT: EventHint = {
  originalException: new TypeError('Cannot read properties of undefined (reading "marta")'),
};

function sent(value: ErrorEvent | Breadcrumb | null): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
}

/**
 * An event as the SDK builds it: the errors linked to the captured one as its cause first, each one
 * pointing at its parent, and the captured error last (`applyAggregateErrorsToEvent` in the SDK).
 */
function eventFrom(...exceptions: Exception[]): ErrorEvent {
  return { type: undefined, event_id: 'a1', exception: { values: exceptions } };
}

/** The text of each exception, as it would leave the page. */
function valuesSent(event: ErrorEvent, hint: EventHint): unknown[] {
  const { exception } = sent(scrubEvent(event, hint)) as { exception: { values: Exception[] } };
  return exception.values.map(({ value }) => value);
}

/** The exception that the SDK builds from the error it captured. */
function captured(type: string, value: string): Exception {
  return {
    type,
    value,
    mechanism: { type: 'auto.function.react.error_handler', handled: false, exception_id: 0 },
  };
}

/** An error linked to the captured one as its cause. */
function linked(type: string, value: string): Exception {
  return {
    type,
    value,
    mechanism: { type: 'chained', handled: true, source: 'cause', exception_id: 1, parent_id: 0 },
  };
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

  it('sends nothing about the person, the page or the browser', () => {
    const text = JSON.stringify(scrubEvent(eventWithEverything(), HINT));

    for (const value of PERSONAL) expect(text).not.toContain(value);
  });

  it('keeps the error and where it happened, with the script addresses cut before the query', () => {
    expect(sent(scrubEvent(eventWithEverything(), HINT)).exception).toEqual({
      values: [
        {
          type: 'TypeError',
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
    expect(sent(scrubEvent(eventWithEverything(), HINT)).sdk).toEqual({
      name: 'sentry.javascript.react',
      version: '11.11.0',
      settings: { infer_ip: 'never' },
    });
  });

  it('keeps requests and page changes without their query string, and drops the rest', () => {
    expect(sent(scrubEvent(eventWithEverything(), HINT)).breadcrumbs).toEqual([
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
    expect(sent(scrubEvent({ type: undefined, event_id: 'a1' }, {}))).toEqual({
      event_id: 'a1',
      sdk: { settings: { infer_ip: 'never' } },
    });
  });
});

// D-SENTRY (ADR-0006): no filter is complete against a health datum written in free text, so the
// text of an error never leaves. A `CodedError` sends its fixed code instead.
describe('scrubEvent and the text of an error', () => {
  it('drops the text of the captured error and of the error that caused it', () => {
    const error = new Error('No recipe fits marta, who is celiac', { cause: new Error('gluten') });
    const event = eventFrom(linked('Error', 'gluten'), captured('Error', error.message));

    expect(valuesSent(event, { originalException: error })).toEqual([undefined, undefined]);
  });

  it('sends the code of a coded error in place of its text', () => {
    const event = eventFrom(captured('CodedError', 'API_CONTRACT_MISMATCH'));

    expect(
      valuesSent(event, { originalException: new CodedError('API_CONTRACT_MISMATCH') }),
    ).toEqual(['API_CONTRACT_MISMATCH']);
  });

  it('drops a text that looks like a code when the error is not a coded one', () => {
    const event = eventFrom(captured('Error', 'API_CONTRACT_MISMATCH'));

    expect(valuesSent(event, { originalException: new Error('API_CONTRACT_MISMATCH') })).toEqual([
      undefined,
    ]);
  });

  it('sends the code, and not the copy that React links to it with the component stack', () => {
    // `reactErrorHandler` links a copy of the error, with the same text, as its cause.
    const copy = linked('React ErrorBoundary CodedError', 'API_CONTRACT_MISMATCH');
    const hint = { originalException: new CodedError('API_CONTRACT_MISMATCH') };

    expect(
      valuesSent(eventFrom(copy, captured('CodedError', 'API_CONTRACT_MISMATCH')), hint),
    ).toEqual([undefined, 'API_CONTRACT_MISMATCH']);
    // Last, but linked to a parent: not the captured error either.
    expect(valuesSent(eventFrom(copy), hint)).toEqual([undefined]);
  });

  it('drops the text of the captured exception when it is not the code of the coded error', () => {
    const event = eventFrom(captured('CodedError', 'No recipe fits marta'));

    expect(
      valuesSent(event, { originalException: new CodedError('API_CONTRACT_MISMATCH') }),
    ).toEqual([undefined]);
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

  // ADR-0011: the ID token of the session travels in `Authorization`. The SDK of Sentry 11 puts the
  // method, the address and the status of a request in its breadcrumb, and the request itself, with
  // its headers, only in the hint, which never leaves. Even a breadcrumb that carried them keeps none.
  it('keeps no header of a request, so the token of the session never leaves', () => {
    const token = 'Bearer sentinel-id-token-0f9e8d7c';

    const kept = sent(
      scrubBreadcrumb({
        type: 'http',
        category: 'fetch',
        data: {
          url: 'https://api.cocotta.test/me',
          method: 'GET',
          status_code: 401,
          Authorization: token,
          headers: { Authorization: token },
          request_headers: { authorization: token },
        },
      }),
    );

    expect(kept).toEqual({
      type: 'http',
      category: 'fetch',
      data: { url: 'https://api.cocotta.test/me', method: 'GET', status_code: 401 },
    });
    expect(JSON.stringify(kept)).not.toContain('sentinel');
  });

  it('leaves out what is not text where text is expected', () => {
    expect(sent(scrubBreadcrumb({ category: 'navigation', data: { from: 1, to: null } }))).toEqual({
      category: 'navigation',
      data: {},
    });
  });

  // The address of a public profile is a person's alias (ADR-0018 § 7), also as the browser writes an
  // «ñ» or an «@», and in the request that reads it.
  it.each([
    ['/@marta_cocina', '/@…'],
    ['/@Marta.Cocina/', '/@…/'],
    ['/%40marta_cocina?x=1', '/@…'],
    ['/@espa%C3%B1a#x', '/@…'],
    ['https://cocotta.test/@marta_cocina', 'https://cocotta.test/@…'],
    [
      'https://api.cocotta.test/public/profiles/marta_cocina',
      'https://api.cocotta.test/public/profiles/…',
    ],
    [
      'https://api.cocotta.test/public/recipes?alias=marta',
      'https://api.cocotta.test/public/recipes',
    ],
    ['/recipes/1', '/recipes/1'],
  ])('keeps no alias of %s', (address, kept) => {
    expect(
      sent(scrubBreadcrumb({ category: 'navigation', data: { from: address, to: address } })),
    ).toEqual({ category: 'navigation', data: { from: kept, to: kept } });
    expect(sent(scrubBreadcrumb({ category: 'fetch', data: { url: address } }))).toEqual({
      category: 'fetch',
      data: { url: kept },
    });
  });

  // A script written in the page has the page's address as its file.
  it('keeps no alias in the stack', () => {
    const frame = {
      filename: 'https://cocotta.test/@marta',
      abs_path: 'https://cocotta.test/@marta',
    };
    const event = {
      type: undefined,
      exception: { values: [{ type: 'Error', stacktrace: { frames: [frame] } }] },
    };

    const kept = JSON.stringify(scrubEvent(event, {}));

    expect(kept).not.toContain('marta');
    expect(kept).toContain('"filename":"https://cocotta.test/@…"');
    expect(kept).toContain('"abs_path":"https://cocotta.test/@…"');
  });
});
