/**
 * In how many seconds an account gets one more place in a quota of a day (ADR-0017), or nothing if it
 * has one now. `left` says, for each thing that counts, how many seconds it still counts, soonest
 * first. A place frees when enough of them leave that fewer than `limit` are left.
 */
export function secondsUntilFree(left: readonly number[], limit: number): number | undefined {
  return left.length < limit ? undefined : left[left.length - limit];
}
