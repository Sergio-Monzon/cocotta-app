import type { Breadcrumb, ErrorEvent, Exception, StackFrame } from '@sentry/nestjs';

// Rule 21, crash reports without health data (ADR-0006). Each event is rebuilt from an allowlist,
// not cleaned with a denylist, so whatever is not named here never leaves the process: also what a
// newer SDK, an integration or a careless `setContext` may add one day. Left out, among others: the
// request with its body, query string, cookies and headers; the user and their IP address; tags,
// extra data and contexts; the server name, the transaction and the list of modules.

/** Outgoing requests: `http` from Node's `http` module, `fetch` from `fetch`. */
const REQUEST_CATEGORIES = new Set(['http', 'fetch']);

/** Cuts the query string and the fragment, where a signed URL keeps its signature. */
function withoutQuery(url: unknown): string | undefined {
  return typeof url === 'string' ? url.split(/[?#]/, 1)[0] : undefined;
}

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

function scrubException({ type, value, module, mechanism, stacktrace }: Exception): Exception {
  return {
    type,
    value,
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
      url: withoutQuery(data.url),
      // `fetch` calls it `method`, and Node's `http` module `http.request.method`.
      method: text(data.method) ?? text(data['http.request.method']),
      status_code: typeof data.status_code === 'number' ? data.status_code : undefined,
    },
  };
}

/** The `beforeSend` of the SDK: what an error report may carry, and nothing else. */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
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
    exception: event.exception && { values: event.exception.values?.map(scrubException) },
    breadcrumbs: event.breadcrumbs?.flatMap((breadcrumb) => {
      const kept = scrubBreadcrumb(breadcrumb);
      return kept === null ? [] : [kept];
    }),
  };
}
