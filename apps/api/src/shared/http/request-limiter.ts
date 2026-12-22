// How many requests one source may send in a minute (D-RATELIMIT, ADR-0017). Each instance of the API
// counts its own: with the three of Cloud Run, a source could send up to three times as many.

/** Far more than a person sends, also writing in the search of the ingredients, a request each letter. */
export const PER_ACCOUNT_PER_MINUTE = 300;

/** Twice as many, because people can share an address, as in a house or an office. */
export const PER_ADDRESS_PER_MINUTE = 600;

/** What a refused source waits, as `Retry-After`: in a minute its bucket is full again. */
export const RETRY_AFTER_SECONDS = 60;

/** The sources that it remembers at once, so that thousands of addresses do not fill the memory. */
const MOST_SOURCES = 10_000;

/** The limiter of the accounts, which the guard uses. */
export const ACCOUNT_REQUEST_LIMITER = Symbol('ACCOUNT_REQUEST_LIMITER');

/**
 * A bucket of requests for each source, which fills again little by little: a source can send all of
 * them at once, and then one each `60 / perMinute` seconds. The source that it heard from the longest
 * time ago goes first when there are too many.
 */
export class RequestLimiter {
  private readonly buckets = new Map<string, { left: number; at: number }>();

  constructor(
    private readonly perMinute: number,
    private readonly now: () => number = Date.now,
    private readonly most = MOST_SOURCES,
  ) {}

  /** Whether `source` may send one more request now, which it counts. */
  take(source: string): boolean {
    const now = this.now();
    const bucket = this.buckets.get(source);
    const left =
      bucket === undefined
        ? this.perMinute
        : Math.min(this.perMinute, bucket.left + ((now - bucket.at) * this.perMinute) / 60_000);
    // Taken out and put back, so that the order of the map is that of the last request.
    this.buckets.delete(source);
    if (this.buckets.size >= this.most) {
      const oldest = this.buckets.keys().next();
      if (oldest.done !== true) this.buckets.delete(oldest.value);
    }
    const allowed = left >= 1;
    this.buckets.set(source, { left: allowed ? left - 1 : left, at: now });
    return allowed;
  }
}

/**
 * The address of whoever sent a request. Google adds it at the end of `X-Forwarded-For` before the
 * request reaches Cloud Run, and what comes before it is what the sender wrote, so it is the last one.
 * Without the header, as in Compose, the address of the connection.
 */
export function clientAddressOf(
  forwardedFor: string | string[] | undefined,
  peer: string | undefined,
): string {
  const header = Array.isArray(forwardedFor) ? forwardedFor.join(',') : (forwardedFor ?? '');
  const last = header.split(',').at(-1)?.trim() ?? '';
  return last !== '' ? last : (peer ?? 'unknown');
}
