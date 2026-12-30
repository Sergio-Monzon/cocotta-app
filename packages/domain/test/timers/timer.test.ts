import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  changeTimerLength,
  extendTimer,
  isTimerOver,
  pauseTimer,
  resumeTimer,
  ringingTimer,
  secondsLeft,
  SHORTEST_CHOSEN_TIMER_SECONDS,
  startTimer,
  timersByEnd,
} from '../../src/timers/timer.js';
import { LONGEST_TIMER_SECONDS } from '../../src/timers/step-times.js';

const NOW = Date.UTC(2026, 11, 29, 12);
const MINUTE = 60;

const after = (seconds: number) => NOW + seconds * 1000;

// ADR-0020 § 4: the time it ends is what is kept, so it is right after the browser slept.
describe('a timer', () => {
  it('counts down from the moment it starts', () => {
    const timer = startTimer(40 * MINUTE, NOW);
    expect(timer).toEqual({ status: 'running', endsAt: after(40 * MINUTE) });
    expect(secondsLeft(timer, NOW)).toBe(40 * MINUTE);
    expect(secondsLeft(timer, after(10 * MINUTE))).toBe(30 * MINUTE);
  });

  it('shows the second that is running, and zero only when it is over', () => {
    const timer = startTimer(60, NOW);
    expect(secondsLeft(timer, NOW + 1)).toBe(60);
    expect(secondsLeft(timer, NOW + 59_999)).toBe(1);
    expect(isTimerOver(timer, NOW + 59_999)).toBe(false);
    expect(secondsLeft(timer, NOW + 60_000)).toBe(0);
    expect(isTimerOver(timer, NOW + 60_000)).toBe(true);
    expect(secondsLeft(timer, NOW + 90_000)).toBe(0);
  });

  it('stops in a pause and goes on from there', () => {
    const paused = pauseTimer(startTimer(10 * MINUTE, NOW), after(4 * MINUTE));
    expect(secondsLeft(paused, after(60 * MINUTE))).toBe(6 * MINUTE);
    expect(isTimerOver(paused, after(60 * MINUTE))).toBe(false);
    expect(resumeTimer(paused, after(60 * MINUTE))).toEqual({
      status: 'running',
      endsAt: after(66 * MINUTE),
    });
  });

  // PO-22.1: a finger that arrives late does not turn off what is already ringing.
  it('cannot be paused once it is over', () => {
    const timer = startTimer(60, NOW);
    expect(pauseTimer(timer, after(61))).toBe(timer);
  });

  it('is the same after pausing a paused one or resuming a running one', () => {
    const running = startTimer(60, NOW);
    const paused = pauseTimer(running, NOW);
    expect(pauseTimer(paused, after(10))).toBe(paused);
    expect(resumeTimer(running, after(10))).toBe(running);
  });

  it('gets longer while it runs and in a pause', () => {
    const running = startTimer(10 * MINUTE, NOW);
    expect(secondsLeft(extendTimer(running, 5 * MINUTE, NOW), NOW)).toBe(15 * MINUTE);
    const paused = extendTimer(pauseTimer(running, NOW), MINUTE, after(30));
    expect(paused.status).toBe('paused');
    expect(secondsLeft(paused, after(30))).toBe(11 * MINUTE);
  });

  it('counts from now if it gets longer once it is over', () => {
    const late = extendTimer(startTimer(60, NOW), 5 * MINUTE, after(10 * MINUTE));
    expect(late).toEqual({ status: 'running', endsAt: after(15 * MINUTE) });
  });

  it('never has more than four hours left', () => {
    const timer = startTimer(LONGEST_TIMER_SECONDS - MINUTE, NOW);
    expect(secondsLeft(extendTimer(timer, 5 * MINUTE, NOW), NOW)).toBe(LONGEST_TIMER_SECONDS);
  });

  it('keeps what is left through any pause', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: LONGEST_TIMER_SECONDS }),
        fc.integer({ min: 0, max: LONGEST_TIMER_SECONDS * 1000 }),
        fc.integer({ min: 0, max: 1e9 }),
        (seconds, runMs, waitMs) => {
          const timer = startTimer(seconds, NOW);
          const pausedAt = NOW + runMs;
          fc.pre(!isTimerOver(timer, pausedAt));
          const resumed = resumeTimer(pauseTimer(timer, pausedAt), pausedAt + waitMs);
          expect(resumed).toEqual({ status: 'running', endsAt: timer.endsAt + waitMs });
        },
      ),
    );
  });
});

// PO-22.1: several at once, and one sound at a time.
describe('several timers', () => {
  const salsa = { step: 5, timer: startTimer(3 * MINUTE, NOW) };
  const oven = { step: 6, timer: startTimer(40 * MINUTE, NOW) };
  const rice = { step: 2, timer: pauseTimer(startTimer(MINUTE, NOW), NOW) };

  it('puts first the one that ends first, and the paused ones last', () => {
    expect(timersByEnd([oven, rice, salsa]).map(({ step }) => step)).toEqual([5, 6, 2]);
  });

  it('puts the paused ones by what they have left', () => {
    const beans = { step: 1, timer: pauseTimer(startTimer(2 * MINUTE, NOW), NOW) };
    expect(timersByEnd([beans, rice, oven]).map(({ step }) => step)).toEqual([6, 2, 1]);
  });

  it('does not change the list it gets', () => {
    const list = [oven, salsa];
    timersByEnd(list);
    expect(list).toEqual([oven, salsa]);
  });

  it('rings only for the one that ended first', () => {
    const all = [oven, rice, salsa];
    expect(ringingTimer(all, after(MINUTE))).toBeUndefined();
    expect(ringingTimer(all, after(3 * MINUTE))).toBe(salsa);
    expect(ringingTimer(all, after(60 * MINUTE))).toBe(salsa);
    expect(ringingTimer([oven, rice], after(60 * MINUTE))).toBe(oven);
  });
});

// ADR-0020 § 3: «Otro tiempo» goes from one minute to four hours.
describe('the length of a timer that someone chooses', () => {
  it.each([
    [40 * MINUTE, 5 * MINUTE, 45 * MINUTE],
    [40 * MINUTE, -MINUTE, 39 * MINUTE],
    [3 * MINUTE, -5 * MINUTE, SHORTEST_CHOSEN_TIMER_SECONDS],
    [30, -MINUTE, SHORTEST_CHOSEN_TIMER_SECONDS],
    [LONGEST_TIMER_SECONDS, MINUTE, LONGEST_TIMER_SECONDS],
  ])('goes from %i s, by %i s, to %i s', (seconds, change, result) => {
    expect(changeTimerLength(seconds, change)).toBe(result);
  });
});
