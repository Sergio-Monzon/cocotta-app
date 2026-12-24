// What the functions that ask the API share, in `recipes.ts` and in `collections.ts`.

/** What a request of the client gives, whether it succeeded or not. */
export interface Reply {
  readonly response: Response;
  readonly data?: unknown;
  readonly error?: unknown;
}

/**
 * The reply of a request; `unanswered` if it never got one, the network; or `unreadable` if it was a
 * success whose body is no JSON, which is a bug.
 */
export async function replyOf(call: Promise<Reply>): Promise<Reply | 'unanswered' | 'unreadable'> {
  return call.catch((failure: unknown) =>
    failure instanceof SyntaxError ? 'unreadable' : 'unanswered',
  );
}

/**
 * How long a request for what is public may take, the API starting from zero on Cloud Run included.
 * Without it, a page could say that it loads forever, with no way to try again.
 */
const PUBLIC_DEADLINE_MS = 15_000;

/** The signal of a request for what is public. */
export const publicDeadline = () => AbortSignal.timeout(PUBLIC_DEADLINE_MS);
