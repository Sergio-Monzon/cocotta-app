/**
 * The count of each timer of «Cocinar ahora» (ADR-0020 § 3 and § 4).
 *
 * A running timer keeps the instant it ends and never what is left: a browser in the background stops
 * counting, and with the end the time is right when it comes back. Instants are milliseconds since
 * 1970, as `Date.now()` gives them, so that the device stores a timer as it is.
 */
import { LONGEST_TIMER_SECONDS } from './step-times.js';

/** «Otro tiempo» counts in minutes. What a step says can be shorter, such as 30 seconds. */
export const SHORTEST_CHOSEN_TIMER_SECONDS = 60;

export interface RunningTimer {
  readonly status: 'running';
  readonly endsAt: number;
}

export interface PausedTimer {
  readonly status: 'paused';
  readonly leftMs: number;
}

export type Timer = RunningTimer | PausedTimer;

function leftMsOf(timer: Timer, now: number): number {
  return timer.status === 'running' ? Math.max(0, timer.endsAt - now) : timer.leftMs;
}

export function startTimer(seconds: number, now: number): RunningTimer {
  return { status: 'running', endsAt: now + seconds * 1000 };
}

/** What the clock shows: the second that is running, so that it says zero only when it is over. */
export function secondsLeft(timer: Timer, now: number): number {
  return Math.ceil(leftMsOf(timer, now) / 1000);
}

export function isTimerOver(timer: Timer, now: number): boolean {
  return timer.status === 'running' && timer.endsAt <= now;
}

/** One that is over stays so: it rings until someone stops it, and a pause is not that. */
export function pauseTimer(timer: Timer, now: number): Timer {
  return timer.status === 'paused' || isTimerOver(timer, now)
    ? timer
    : { status: 'paused', leftMs: leftMsOf(timer, now) };
}

export function resumeTimer(timer: Timer, now: number): RunningTimer {
  return timer.status === 'running' ? timer : { status: 'running', endsAt: now + timer.leftMs };
}

/** «+1 min» and «+5 min». One that is over has nothing left, so it counts from now. */
export function extendTimer(timer: Timer, seconds: number, now: number): Timer {
  const leftMs = Math.min(leftMsOf(timer, now) + seconds * 1000, LONGEST_TIMER_SECONDS * 1000);
  return timer.status === 'running'
    ? { status: 'running', endsAt: now + leftMs }
    : { status: 'paused', leftMs };
}

/** The first to end goes first. The paused ones, which have no end, go last. */
export function timersByEnd<T extends { readonly timer: Timer }>(timers: readonly T[]): T[] {
  const order = ({ timer }: T): [number, number] =>
    timer.status === 'running' ? [0, timer.endsAt] : [1, timer.leftMs];
  return timers.toSorted((one, other) => {
    const [[status, time], [otherStatus, otherTime]] = [order(one), order(other)];
    return status - otherStatus || time - otherTime;
  });
}

/** The one that sounds: of all that are over, the first that ended, until someone stops it. */
export function ringingTimer<T extends { readonly timer: Timer }>(
  timers: readonly T[],
  now: number,
): T | undefined {
  return timersByEnd(timers).find(({ timer }) => isTimerOver(timer, now));
}

/** The −5, −1, +1 and +5 of «Otro tiempo». */
export function changeTimerLength(seconds: number, change: number): number {
  return Math.min(Math.max(seconds + change, SHORTEST_CHOSEN_TIMER_SECONDS), LONGEST_TIMER_SECONDS);
}
