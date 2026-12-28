/** An id of the table. Postgres fails with any other text, which is simply the id of nothing. */
export const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/iu;
