/**
 * The values of a text that says when a quota of a day has a place again (D-RATELIMIT, ADR-0017):
 * `cuando` chooses the sentence, and `hora` is the time, on the clock of the device.
 */
export interface WaitValues {
  readonly cuando: 'hoy' | 'manana' | 'otro';
  readonly hora: Date;
}

/**
 * From the seconds of `Retry-After`, or nothing if the answer did not say. The time goes up to the next
 * minute, so that «a partir de las 11:00» is never before the place frees.
 */
export function waitValues(retryAfter: number | undefined, now = new Date()): WaitValues {
  if (retryAfter === undefined) return { cuando: 'otro', hora: now };
  const minute = 60_000;
  const hora = new Date(Math.ceil((now.getTime() + retryAfter * 1_000) / minute) * minute);
  return { cuando: hora.toDateString() === now.toDateString() ? 'hoy' : 'manana', hora };
}

/** The seconds of `Retry-After`, if the answer has them as HTTP writes them: a whole number. */
export function retryAfterOf(response: Response): number | undefined {
  const value = response.headers.get('retry-after');
  return value !== null && /^\d+$/.test(value) ? Number(value) : undefined;
}
