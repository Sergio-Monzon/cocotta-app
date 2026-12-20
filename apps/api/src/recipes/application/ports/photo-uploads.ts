/** The photos that each account stored, for its quota in a day (D-RATELIMIT, ADR-0017). */
export interface PhotoUploads {
  /** How many photos the account stored in the last 24 hours. */
  inLastDay(accountId: string): Promise<number>;
  /** Notes one more, now, and forgets those of the account that are more than a day old. */
  record(accountId: string): Promise<void>;
}

export const PHOTO_UPLOADS = Symbol('PHOTO_UPLOADS');
