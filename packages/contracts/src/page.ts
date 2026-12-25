import { z } from 'zod';

/** Where a page starts: the `next` of the answer before, as it came. */
export const cursorSchema = z.string().regex(/^\d{1,16}_[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/);

/** The query of the lists of the session that come page by page, twenty at most in each answer. */
export const pageQuerySchema = z.strictObject({
  /** The `next` of the answer before, as it came. Without it, the first page. */
  after: cursorSchema.optional(),
});

/** What each page says of the next one: its `after`, or null if there are no more. */
export const nextSchema = z.string().nullable();

export type PageQuery = z.infer<typeof pageQuerySchema>;
