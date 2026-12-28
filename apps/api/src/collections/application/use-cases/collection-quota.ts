import { secondsUntilFree } from '../../../recipes/application/use-cases/daily-quota.js';
import { CODES } from '../../../shared/errors/codes.js';
import { RetryLaterError } from '../../../shared/errors/retry-later-error.js';
import type { CollectionRepository } from '../ports/collection-repository.js';

/**
 * New collections of an account in 24 hours, as many as recipes and for the same reason (D-RATELIMIT,
 * ADR-0017): the public account of the README cannot fill the database of everyone.
 */
export const COLLECTIONS_PER_DAY = 50;

/** Refuses one more if the account already created today's. Deleting one gives its place back. */
export async function checkQuota(
  collections: CollectionRepository,
  accountId: string,
): Promise<void> {
  const wait = secondsUntilFree(await collections.createdInLastDay(accountId), COLLECTIONS_PER_DAY);
  if (wait !== undefined) throw new RetryLaterError(CODES.COLLECTIONS_DAILY_FULL, wait);
}
