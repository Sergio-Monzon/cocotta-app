import type { Breadcrumb, ErrorEvent, EventHint, Exception, StackFrame } from '@sentry/nestjs';

import { codeOf } from '../errors/coded-error.js';

// Rule 21, crash reports without health data (ADR-0006). Each event is rebuilt from an allowlist,
// not cleaned with a denylist, so whatever is not named here never leaves the process: also what a
// newer SDK, an integration or a careless `setContext` may add one day. Left out, among others: the
// text of each error (D-SENTRY); the request with its body, query string, cookies and headers; the
// user and their IP address; tags, extra data and contexts; the server name, the transaction and
// the list of modules.

/** Outgoing requests: `http` from Node's `http` module, `fetch` from `fetch`. */
const REQUEST_CATEGORIES = new Set(['http', 'fetch']);

/** Cuts the query string and the fragment, where a signed URL keeps its signature. */
function withoutQuery(url: unknown): string | undefined {
  return typeof url === 'string' ? url.split(/[?#]/, 1)[0] : undefined;
}

/** The random name of a photo in the storage (ADR-0016). */
const UUID = /[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}/giu;

function text(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

/** Where the error happened and the source lines around it. Not `vars`: the values of variables. */
function scrubFrame(frame: StackFrame): StackFrame {
  return {
    filename: frame.filename,
    abs_path: frame.abs_path,
    function: frame.function,
    module: frame.module,
    lineno: frame.lineno,
    colno: frame.colno,
    in_app: frame.in_app,
    pre_context: frame.pre_context,
    context_line: frame.context_line,
    post_context: frame.post_context,
  };
}

/**
 * The text of an exception never leaves (D-SENTRY): no filter is complete against a health datum in
 * free text. Only the code of a coded error stands in for it, and only on the exception that the SDK
 * built from that error: the last one, linked to no parent, whose text is exactly that code. A cause
 * or a copy linked to it, such as the one React adds in the web, cannot prove that, so it goes bare.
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
    // one that caused it.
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
 * Keeps the outgoing requests that led to the error, without their query string, and drops every
 * other breadcrumb: a log line or a message can hold any text.
 */
export function scrubBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
  const { type, category, level, timestamp } = breadcrumb;
  if (category === undefined || !REQUEST_CATEGORIES.has(category)) return null;

  const data: Record<string, unknown> = breadcrumb.data ?? {};
  return {
    type,
    category,
    level,
    timestamp,
    data: {
      url: withoutQuery(data.url)?.replace(UUID, '…'),
      // `fetch` calls it `method`, and Node's `http` module `http.request.method`.
      method: text(data.method) ?? text(data['http.request.method']),
      status_code: typeof data.status_code === 'number' ? data.status_code : undefined,
    },
  };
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
    // Also an instruction to Sentry: never work out the IP address of whoever sent the event.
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
