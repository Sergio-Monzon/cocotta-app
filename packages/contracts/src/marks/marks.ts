import { z } from 'zod';

/** A day of the calendar in the time zone of the account, `YYYY-MM-DD`. */
const daySchema = z.string();

/**
 * The answer of `POST /recipes/{id}/marks` (COM-3, PO-8): the mark, and how the web celebrates it. The
 * API decides it, because it depends on every other mark of the account.
 */
export const markResponseSchema = z.object({
  /** What `DELETE /recipes/{id}/marks/{day}` takes to withdraw it. */
  day: daySchema,
  celebration: z.enum(['complete', 'brief']),
  /** The level that the account reaches with this mark, or `null` if it reaches none (COM-2). */
  level: z.int().nullable(),
});

/** The answer of `GET /recipes/{id}/marks`: the day of the mark of today, or `null` without one. */
export const todaysMarkResponseSchema = z.object({ day: daySchema.nullable() });

export type MarkResponse = z.infer<typeof markResponseSchema>;
export type TodaysMarkResponse = z.infer<typeof todaysMarkResponseSchema>;
