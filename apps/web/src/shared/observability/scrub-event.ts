import type { Breadcrumb, ErrorEvent, EventHint, Exception, StackFrame } from '@sentry/react';

import { codeOf } from '../errors/coded-error';

// Rule 21, crash reports without health data (ADR-0006). The same allowlist as in the API, for what
// a browser adds. Left out, among others: the text of each error (D-SENTRY); the request, with the
// address of the page and its query string, the browser and the referrer; the user; tags, extra
// data and contexts, such as the time zone; and the transaction. Only `sentry.ts` imports this file,
// so it stays out of the bundle too.

/** Requests, and moves from one page of the app to another. */
const KEPT_CATEGORIES = new Set(['fetch', 'xhr', 'navigation']);

/** The alias of a person, in the address of their profile and in the request that reads it. */
const PROFILE = /\/(?:@|%40)[^/]*/giu;
const PROFILE_REQUEST = /(\/public\/profiles\/)[^/]+/giu;

/**
 * Cuts the query string and the fragment, where the address of a page can carry anything, and the alias
 * of a public profile (ADR-0018 § 7).
 */
function scrubAddress(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined;
  return url.split(/[?#]/, 1)[0]?.replace(PROFILE, '/@…').replace(PROFILE_REQUEST, '$1…');
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

/** Where the error happened. Not `vars`, the values of variables. */
function scrubFrame(frame: StackFrame): StackFrame {
  return {
    filename: scrubAddress(frame.filename),
    abs_path: scrubAddress(frame.abs_path),
    function: frame.function,
    module: frame.module,
    lineno: frame.lineno,
    colno: frame.colno,
    in_app: frame.in_app,
  };
}

/**
 * The text of an exception never leaves (D-SENTRY): no filter is complete against a health datum in
 * free text. Only the code of a coded error stands in for it, and only on the exception that the SDK
 * built from that error: the last one, linked to no parent, whose text is exactly that code. A cause,
 * or the copy that React links to it with the component stack, cannot prove that, so it goes bare.
 */
function codeFor(exception: Exception, captured: Exception | undefined, hint: EventHint) {
  const code = codeOf(hint.originalException);
  const isCaptured = exception === captured && exception.mechanism?.parent_id === undefined;
  return isCaptured && code !== undefined && exception.value === code ? code : undefined;
}

function scrubException(
  { type, module, mechanism, stacktrace }: Exception,
  code: string | undefined,
): Exception {
  return {
    type,
    value: code,
    module,
    // Not `data`, which is free-form. The rest says how it was caught, and links an error to the
    // one that caused it, such as the component stack of React.
    mechanism: mechanism && {
      type: mechanism.type,
      handled: mechanism.handled,
      synthetic: mechanism.synthetic,
      source: mechanism.source,
      is_exception_group: mechanism.is_exception_group,
      exception_id: mechanism.exception_id,
      parent_id: mechanism.parent_id,
    },
    stacktrace: stacktrace && { frames: stacktrace.frames?.map(scrubFrame) },
  };
}

/**
 * Keeps the requests and the page changes that led to the error, without their query string, and
 * drops every other breadcrumb: a log line, a click or a message can hold any text.
 */
export function scrubBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
  const { type, category, level, timestamp } = breadcrumb;
  if (category === undefined || !KEPT_CATEGORIES.has(category)) return null;

  const data: Record<string, unknown> = breadcrumb.data ?? {};
  const kept =
    category === 'navigation'
      ? { from: scrubAddress(data.from), to: scrubAddress(data.to) }
      : {
          url: scrubAddress(data.url),
          method: text(data.method),
          status_code: typeof data.status_code === 'number' ? data.status_code : undefined,
        };
  return { type, category, level, timestamp, data: kept };
}

/** The `beforeSend` of the SDK: what an error report may carry, and nothing else. */
export function scrubEvent(event: ErrorEvent, hint: EventHint): ErrorEvent {
  const exceptions = event.exception?.values;
  // The SDK puts the captured error last, after the errors linked to it as its cause.
  const captured = exceptions?.at(-1);
  return {
    type: undefined,
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: event.platform,
    level: event.level,
    environment: event.environment,
    release: event.release,
    // Also an instruction to Sentry: never work out the IP address of the visitor.
    sdk: { name: event.sdk?.name, version: event.sdk?.version, settings: { infer_ip: 'never' } },
    exception: event.exception && {
      values: exceptions?.map((exception) =>
        scrubException(exception, codeFor(exception, captured, hint)),
      ),
    },
    breadcrumbs: event.breadcrumbs?.flatMap((breadcrumb) => {
      const kept = scrubBreadcrumb(breadcrumb);
      return kept === null ? [] : [kept];
    }),
  };
}
