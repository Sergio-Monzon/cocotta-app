import { sql } from 'kysely';

// The lists that come page by page, each one from the newest to the oldest. The cursor carries the
// instant and the id of the last row that was seen, so that a page neither skips nor repeats a row when
// others come and go meanwhile, and it still works once that row is gone (ADR-0018 § 1).

/** How many rows a page has at most. */
export const PAGE_SIZE = 20;

/** One more than a page, to know whether there is another one. */
export const PAGE_LIMIT = PAGE_SIZE + 1;

/**
 * An instant in whole microseconds, as Postgres keeps it: a `Date` would lose three digits, and the
 * next page would skip a row or say it twice.
 */
export const microsOf = (instant: string) =>
  sql<string>`(extract(epoch from ${sql.ref(instant)}) * 1000000)::bigint::text`;

/** Whether a row, ordered by `instant` and then by `id`, both descending, comes after the cursor. */
export function comesAfter(cursor: string, instant: string, id: string) {
  const [micros, last] = cursor.split('_');
  return sql<boolean>`(${sql.ref(instant)}, ${sql.ref(id)}) < ('epoch'::timestamptz + ${micros}::bigint * interval '1 microsecond', ${last}::uuid)`;
}

/** The page that `rows` holds, read with `PAGE_LIMIT`, and where the next one starts, if there is any. */
export function pageOf<Row extends { readonly micros: string }>(
  rows: readonly Row[],
  idOf: (row: Row) => string,
): { readonly page: readonly Row[]; readonly next: string | null } {
  const page = rows.slice(0, PAGE_SIZE);
  const last = page.at(-1);
  return {
    page,
    next: rows.length > PAGE_SIZE && last !== undefined ? `${last.micros}_${idOf(last)}` : null,
  };
}
