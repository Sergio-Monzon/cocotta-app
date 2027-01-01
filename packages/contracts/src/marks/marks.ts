import { z } from 'zod';

/** A day of the calendar in the time zone of the account, `YYYY-MM-DD`. */
const daySchema = z.string();

/**
 * The answer of `POST /recipes/{id}/marks` (COM-3). How the web celebrates the mark depends only on the
 * screen where it was made (ADR-0021).
 */
export const markResponseSchema = z.object({
  /** What `DELETE /recipes/{id}/marks/{day}` takes to withdraw it. */
  day: daySchema,
  /** The level that the account reaches with this mark, or `null` if it reaches none (COM-2). */
  level: z.int().nullable(),
});

/** The answer of `GET /recipes/{id}/marks`: the day of the mark of today, or `null` without one. */
export const todaysMarkResponseSchema = z.object({ day: daySchema.nullable() });

export type MarkResponse = z.infer<typeof markResponseSchema>;
export type TodaysMarkResponse = z.infer<typeof todaysMarkResponseSchema>;
