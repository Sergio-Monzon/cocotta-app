// The instant of the API, as the use cases see it (ADR-0004). The domain never reads the clock: the
// instant enters it as an argument, and in the API it comes from here, so that a test can choose it,
// as the change of day of the marks and the expiry of an invitation need.

/** Identifies the port before NestJS, which cannot see an interface at run time (ADR-0004). */
export const CLOCK = Symbol('CLOCK');

export interface Clock {
  now(): Date;
}

/** The clock of the machine, the one the running API uses. */
export const systemClock: Clock = {
  now: () => new Date(),
};
